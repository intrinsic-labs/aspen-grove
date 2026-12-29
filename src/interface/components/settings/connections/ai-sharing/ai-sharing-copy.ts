import type { OnboardingSymbol } from '../../../onboarding/intro/OnboardingIcon';

type AiSharingPoint = {
  readonly icon: OnboardingSymbol;
  readonly text: string;
};

/**
 * What the consent step says. It has to stay true: what is sent, who gets
 * it, and how to stop. Naming a new hosted provider here is part of adding
 * one (`ai-sharing-copy.test.ts` checks).
 */
export const AI_SHARING_POINTS: readonly AiSharingPoint[] = [
  {
    icon: 'bubble.left.and.text.bubble.right',
    text: 'Your messages, the branch above them and any system prompt go to the provider you connect, for replies and tree titles.',
  },
  {
    icon: 'point.bottomleft.forward.to.point.topright.filled.scurvepath',
    text: 'OpenRouter passes them to the company running the model you pick. Anthropic and OpenAI get them directly.',
  },
  {
    icon: 'key',
    text: "Nothing goes to Intrinsic Labs. Remove a provider's key to stop sending to it.",
  },
];
