import { describe, expect, it } from '@jest/globals';
import {
  PROVIDER_KEY_CONFIGS,
  PROVIDER_PRIVACY_LINKS,
} from '../provider-key-config';
import { AI_SHARING_POINTS } from './ai-sharing-copy';

describe('the AI sharing consent step', () => {
  it('names every hosted provider and links its privacy policy', () => {
    const copy = AI_SHARING_POINTS.map((point) => point.text).join(' ');
    for (const { name, provider } of PROVIDER_KEY_CONFIGS) {
      expect(copy).toContain(name);
      expect(
        PROVIDER_PRIVACY_LINKS.filter((link) => link.provider === provider)
      ).toHaveLength(1);
    }
  });
});
