import { continuationGenerateTestIds } from './ContinuationGenerateControl';

test("chat's Generate control keeps its selectors", () => {
  expect(continuationGenerateTestIds()).toEqual({
    root: 'chat-continuation-generate',
    decrease: 'chat-continuation-count-decrease',
    value: 'chat-continuation-count-value',
    increase: 'chat-continuation-count-increase',
    stop: 'chat-continuation-stop-all',
    button: 'chat-continuation-generate-button',
  });
});
