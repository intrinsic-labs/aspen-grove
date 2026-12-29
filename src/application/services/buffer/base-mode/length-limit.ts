import type { TextStage } from './text-stage';

/** English prose averages about four characters a token. */
const TOKENS_PER_CHARACTER = 0.25;
/** Kana, Han and Hangul run close to a token a character. */
const WIDE_CHARACTER = /[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/;
/** How far past the limit a word may run before it is cut anyway. */
const MAX_WORD_OVERRUN = 32;

export type LengthLimit = TextStage & { readonly reached: () => boolean };

/**
 * Keeps a continuation to the length the user chose. The provider's own limit
 * can't do it, because that also counts thinking. The count is an estimate,
 * and the last word is finished rather than split.
 */
export const createLengthLimit = (maxTokens: number): LengthLimit => {
  let tokens = 0;
  let overrun = 0;
  let reached = false;

  return {
    push: (text) => {
      if (reached) return '';
      let shown = '';
      for (const character of text) {
        const wide = WIDE_CHARACTER.test(character);
        if (
          tokens >= maxTokens &&
          (wide || /\s/.test(character) || overrun >= MAX_WORD_OVERRUN)
        ) {
          reached = true;
          break;
        }
        if (tokens >= maxTokens) overrun += 1;
        tokens += wide ? 1 : TOKENS_PER_CHARACTER * character.length;
        shown += character;
      }
      return shown;
    },
    end: () => '',
    reached: () => reached,
  };
};
