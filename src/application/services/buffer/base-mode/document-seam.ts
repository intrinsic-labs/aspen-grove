import { documentCue } from './document-cue';
import type { TextStage } from './text-stage';

/** Explicit ranges: Hermes' support for `\p{…}` is not relied on. */
const WORD_START = /^[0-9A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u052F]/;
/** Ends after which a new word needs a space; an opening quote is not one. */
const NEEDS_SPACE_AFTER =
  /[0-9A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u052F.,;:!?)\]…”’]$/;
const ENDS_IN_LETTER = /[A-Za-z]$/;
/** Alone ("nd", "ck", "s") these are no word, so they end the last one. */
const CONSONANTS = /^[b-df-hj-np-tv-xz]+/;
const INVISIBLE_START = /^[\u200B\uFEFF]+/;

/** `text` without the leading whitespace the document already ends with. */
const withoutRepeatedSpace = (ending: string, text: string): string => {
  const leading = /^\s*/.exec(text)?.[0] ?? '';
  for (
    let size = Math.min(leading.length, ending.length);
    size > 0;
    size -= 1
  ) {
    if (ending.endsWith(leading.slice(0, size))) return text.slice(size);
  }
  return text;
};

/**
 * Joins a chat model's text to the document. The model was asked to start by
 * repeating the document's last word (`documentCue`): when it does, that word
 * is removed and the rest joins exactly, mid-word included. When it doesn't,
 * only spacing is repaired: a repeated space goes, a missing one is added.
 */
export const createDocumentSeam = (document: string): TextStage => {
  const cue = documentCue(document);
  const ending = /\s*$/.exec(document)?.[0] ?? '';
  let held: string | null = '';

  const join = (raw: string, final: boolean): string | null => {
    const text = raw.replace(INVISIBLE_START, '');
    const start = text.trimStart();
    if (cue !== null && start.length < cue.length && cue.startsWith(start)) {
      return final ? '' : null;
    }
    const echoed = cue !== null && start.startsWith(cue);
    const rest = echoed ? start.slice(cue.length) : text;
    if (cue === null || ending) {
      // The whole run of leading space must be in before it is judged.
      if (!final && !rest.trim()) return null;
      // A blank page opens with its first word, not with space.
      return cue === null
        ? rest.trimStart()
        : withoutRepeatedSpace(ending, rest);
    }
    if (echoed) return rest;
    const consonants = ENDS_IN_LETTER.test(document)
      ? CONSONANTS.exec(rest)?.[0]
      : undefined;
    // Whether they are a whole word shows only once something follows them.
    if (!final && consonants === rest) return null;
    const endsWord =
      consonants !== undefined &&
      !WORD_START.test(rest.slice(consonants.length));
    const needsSpace =
      !endsWord && NEEDS_SPACE_AFTER.test(document) && WORD_START.test(rest);
    return needsSpace ? ` ${rest}` : rest;
  };

  return {
    push: (text) => {
      if (held === null) return text;
      held += text;
      const joined = join(held, false);
      if (joined === null) return '';
      held = null;
      return joined;
    },
    end: () => {
      const rest = held ? (join(held, true) ?? '') : '';
      held = null;
      return rest;
    },
  };
};
