import {
  BUFFER_GENERATE_SETTLEMENT_GUARD_MS,
  createGenerateAfterStopGuard,
} from './generate-after-stop-guard';

test('a press right after Stop becomes Generate is ignored', () => {
  let time = 1_000;
  const generate = jest.fn();
  const guard = createGenerateAfterStopGuard(() => time);

  guard.update(true);
  guard.update(false);
  expect(guard.run(generate)).toBe(false);
  expect(generate).not.toHaveBeenCalled();

  time += BUFFER_GENERATE_SETTLEMENT_GUARD_MS;
  expect(guard.run(generate)).toBe(true);
  expect(generate).toHaveBeenCalledTimes(1);
});
