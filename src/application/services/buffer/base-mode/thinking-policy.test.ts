import type { CatalogReasoning } from '@application/services/llm';
import { thinkingPolicy } from './thinking-policy';

const openRouter = (
  reasoning?: CatalogReasoning,
  supportedParameters?: string[]
) =>
  thinkingPolicy('openrouter', 'm', {
    id: 'm',
    reasoning,
    supportedParameters,
  });

it('asks an OpenRouter model for the least thinking it allows', () => {
  expect(
    openRouter({ mandatory: true, supportedEfforts: ['high', 'low'] }).reasoning
  ).toEqual({ effort: 'low' });
  expect(
    openRouter({ mandatory: false, supportedEfforts: ['high', 'none'] })
      .reasoning
  ).toEqual({ effort: 'none' });
  expect(openRouter({ mandatory: false }).reasoning).toBe('off');
  expect(openRouter({ mandatory: true }).reasoning).toBeUndefined();
});

it('allows room for thinking unless the model is known not to think', () => {
  const known = openRouter(undefined, ['temperature']).headroomTokens;
  expect(known).toBeLessThan(100);
  expect(openRouter(undefined, ['reasoning']).headroomTokens).toBe(2048);
  expect(thinkingPolicy('openrouter', 'm', null).headroomTokens).toBe(2048);
  expect(thinkingPolicy('lmstudio', 'm', null)).toEqual({
    headroomTokens: 2048,
  });
});

it('sends direct providers low effort, except models that cannot reason', () => {
  expect(thinkingPolicy('anthropic', 'claude', null).reasoning).toEqual({
    effort: 'low',
  });
  expect(thinkingPolicy('openai', 'gpt-6.3-astra', null).reasoning).toEqual({
    effort: 'low',
  });
  expect(thinkingPolicy('openai', 'gpt-4.1', null).reasoning).toBeUndefined();
});
