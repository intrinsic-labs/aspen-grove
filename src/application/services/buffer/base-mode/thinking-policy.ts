import type {
  BaseModelCatalogEntry,
  ReasoningSetting,
} from '@application/services/llm';
import type { RoutableProvider } from '@domain/entities';

export type ThinkingPolicy = {
  /** The least thinking the model allows; absent when it can't be asked for. */
  readonly reasoning?: ReasoningSetting;
  /** Output tokens to allow beyond the chosen length, which thinking uses. */
  readonly headroomTokens: number;
};

/** Room for the repeated last word, and for estimating length by character. */
const TEXT_HEADROOM = 64;
/** Some models think for a few hundred tokens even at their lowest setting. */
const THINKING_HEADROOM = 2048;

/** OpenAI's GPT-4 families don't reason, and refuse the setting. */
const OPENAI_WITHOUT_REASONING = /^(?:chatgpt-4|gpt-4|gpt-3)/;

/**
 * A continuation wants the model's first instinct, and thinking counts
 * against the same output limit as the text: at 50 tokens most models spent
 * it all and returned nothing. So each is asked for the least it allows.
 */
export const thinkingPolicy = (
  provider: RoutableProvider,
  model: string,
  entry: BaseModelCatalogEntry | null
): ThinkingPolicy => {
  if (provider === 'openrouter') {
    const reasoning = entry?.reasoning;
    if (!reasoning) {
      const known =
        entry !== null && !entry.supportedParameters?.includes('reasoning');
      return { headroomTokens: known ? TEXT_HEADROOM : THINKING_HEADROOM };
    }
    // OpenRouter lists efforts from the highest down.
    const lowest = reasoning.supportedEfforts?.at(-1);
    const setting: ReasoningSetting | undefined = lowest
      ? { effort: lowest }
      : reasoning.mandatory
        ? undefined
        : 'off';
    return {
      ...(setting ? { reasoning: setting } : {}),
      headroomTokens: THINKING_HEADROOM,
    };
  }
  if (provider === 'openai' && OPENAI_WITHOUT_REASONING.test(model)) {
    return { headroomTokens: TEXT_HEADROOM };
  }
  if (provider === 'lmstudio') return { headroomTokens: THINKING_HEADROOM };
  return { reasoning: { effort: 'low' }, headroomTokens: THINKING_HEADROOM };
};
