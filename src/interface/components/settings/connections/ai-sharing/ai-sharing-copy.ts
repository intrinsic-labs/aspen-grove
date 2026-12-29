/**
 * The consent notice, set like plain terms. It has to stay true: what is
 * sent, who gets it, and how to stop. Its last line links every hosted
 * provider's policy (`PROVIDER_PRIVACY_LINKS`), so adding a provider adds it
 * here too, and calls for asking again.
 */
export const AI_SHARING_NOTICE = {
  title: 'AI Data Sharing',
  required: 'Apple and Google require this notice.',
  paragraphs: [
    'When you use an AI provider, Aspen Grove sends it your messages, the branch above them and any system prompt, to write replies and tree titles. OpenRouter also passes them to the company running the model you pick.',
    'Nothing is sent to Intrinsic Labs. To stop sending to a provider, remove its key.',
  ],
  policies:
    "Each provider's privacy policy covers what it does with your text:",
  agree: 'Agree',
} as const;
