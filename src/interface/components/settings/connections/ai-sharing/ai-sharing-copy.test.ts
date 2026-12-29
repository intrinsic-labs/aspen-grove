import { describe, expect, it } from '@jest/globals';
import {
  PROVIDER_KEY_CONFIGS,
  PROVIDER_PRIVACY_LINKS,
} from '../provider-key-config';

describe('the AI sharing notice', () => {
  it('names and links every hosted provider', () => {
    expect(PROVIDER_PRIVACY_LINKS.map((link) => link.name)).toEqual(
      PROVIDER_KEY_CONFIGS.map((config) => config.name)
    );
  });
});
