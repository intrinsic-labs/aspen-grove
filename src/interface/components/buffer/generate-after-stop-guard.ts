export const BUFFER_GENERATE_SETTLEMENT_GUARD_MS = 600;

export const createGenerateAfterStopGuard = (
  now: () => number = Date.now,
  delay = BUFFER_GENERATE_SETTLEMENT_GUARD_MS
) => {
  let wasRunning = false;
  let blockedUntil = 0;

  return {
    update(running: boolean) {
      if (wasRunning && !running) blockedUntil = now() + delay;
      wasRunning = running;
    },
    run(action: () => void): boolean {
      if (now() < blockedUntil) return false;
      action();
      return true;
    },
  };
};
