import {
  LlmProviderError,
  type ReasoningSetting,
} from '@application/services/llm';

/** One way of asking; a refused or empty answer moves on to the next. */
export type BaseModeAttempt = {
  readonly reasoning?: ReasoningSetting;
  /** Whether the model is asked to begin by repeating the last word. */
  readonly askForCue: boolean;
};

/** The model finished normally but added nothing to the document. */
export class NothingAddedError extends Error {
  constructor(readonly finished: boolean) {
    super(
      'The model returned no text to add. Try again, or choose another model.'
    );
    this.name = 'NothingAddedError';
  }
}

const LOW: ReasoningSetting = { effort: 'low' };

const gentler = (refused: ReasoningSetting): ReasoningSetting | undefined =>
  refused === 'off' || refused.effort !== LOW.effort ? LOW : undefined;

/**
 * What to try after `error`, or null to give up. A provider can refuse the
 * thinking level its own catalog lists (Mistral does), so `low` is tried and
 * then none is named. A small model can repeat the last word and stop there,
 * so it is asked once more without that instruction.
 */
export const nextAttempt = (
  error: unknown,
  { reasoning, askForCue }: BaseModeAttempt
): BaseModeAttempt | null => {
  if (
    reasoning !== undefined &&
    error instanceof LlmProviderError &&
    error.code === 'invalidRequest'
  ) {
    return { reasoning: gentler(reasoning), askForCue };
  }
  if (error instanceof NothingAddedError && error.finished && askForCue) {
    return { reasoning, askForCue: false };
  }
  return null;
};
