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
    text: 'To get a reply, Aspen Grove sends your messages, the branch above them and any system prompt to the provider you connect. It may send the first exchange again to title the tree.',
  },
  {
    icon: 'point.bottomleft.forward.to.point.topright.filled.scurvepath',
    text: 'Anthropic and OpenAI get your text directly. OpenRouter passes it on to the company running the model you pick.',
  },
  {
    icon: 'key',
    text: 'Nothing goes to Intrinsic Labs. To stop sending to a provider, remove its key.',
  },
];
