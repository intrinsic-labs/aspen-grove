/** A piece shorter than this could also be how the new text begins. */
const MIN_CUE_LENGTH = 4;
/** Past this a "word" is a URL, or a script written without spaces. */
const MAX_CUE_LENGTH = 24;
const LONG_PIECE_CUE_LENGTH = 12;

const isLowSurrogate = (text: string, index: number): boolean =>
  /[\uDC00-\uDFFF]/.test(text.charAt(index));

/**
 * The document's last word, which the model is asked to begin with so the app
 * can see exactly where its text joins. A short last word takes the one
 * before it too. Null when the document is blank.
 */
export const documentCue = (document: string): string | null => {
  const text = document.trimEnd();
  const last = /\S+$/.exec(text)?.[0];
  if (!last) return null;
  if (last.length > MAX_CUE_LENGTH) {
    const start = text.length - LONG_PIECE_CUE_LENGTH;
    return text.slice(isLowSurrogate(text, start) ? start + 1 : start);
  }
  if (last.length >= MIN_CUE_LENGTH) return last;
  const pair = /\S+ \S+$/.exec(text)?.[0];
  return pair && pair.length <= MAX_CUE_LENGTH ? pair : last;
};
