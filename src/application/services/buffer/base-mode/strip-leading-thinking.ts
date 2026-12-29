import type { TextStage } from './text-stage';

const OPEN = '<think>';
const CLOSE = '</think>';

/**
 * Drops a `<think>…</think>` block at the very start of a reply. LM Studio
 * can send a reasoning model's thinking inside the text, and it isn't part of
 * the document. A block that never closes was all thinking, so nothing shows.
 */
export const stripLeadingThinking = (): TextStage => {
  let held = '';
  let state: 'deciding' | 'after-block' | 'passing' = 'deciding';

  /** The space between the block and the text belongs to neither. */
  const afterBlock = (text: string): string => {
    const rest = text.trimStart();
    state = rest ? 'passing' : 'after-block';
    return rest;
  };

  return {
    push: (text) => {
      if (state === 'passing') return text;
      if (state === 'after-block') return afterBlock(text);
      held += text;
      const start = held.trimStart();
      if (start.length < OPEN.length && OPEN.startsWith(start)) return '';
      if (!start.startsWith(OPEN)) {
        state = 'passing';
        return held;
      }
      const close = start.indexOf(CLOSE);
      return close < 0 ? '' : afterBlock(start.slice(close + CLOSE.length));
    },
    end: () =>
      state === 'deciding' && !held.trimStart().startsWith(OPEN) ? held : '',
  };
};
