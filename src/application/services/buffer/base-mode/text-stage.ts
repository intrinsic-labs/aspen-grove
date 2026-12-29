/** One step of a streamed text pipeline; it may hold text back until sure. */
export type TextStage = {
  /** Takes the next piece and returns what can be shown now. */
  readonly push: (text: string) => string;
  /** The stream ended: returns whatever was still held back. */
  readonly end: () => string;
};
