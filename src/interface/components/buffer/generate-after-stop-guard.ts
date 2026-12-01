import { useCallback, useLayoutEffect, useRef } from 'react';

export const BUFFER_GENERATE_SETTLEMENT_GUARD_MS = 1000;

export const createGenerateAfterStopGuard = (
  now: () => number = Date.now,
  delay = BUFFER_GENERATE_SETTLEMENT_GUARD_MS
) => {
  let blockedUntil = 0;

  return {
    block() {
      blockedUntil = Math.max(blockedUntil, now() + delay);
    },
    run(action: () => void): boolean {
      if (now() < blockedUntil) return false;
      action();
      return true;
    },
  };
};

/**
 * Owns the late-Stop guard above the controls, whose streaming and settled
 * faces may be different React instances. Stop begins the guard immediately;
 * the running-to-settled commit restarts it when Generate becomes visible.
 */
export const useGenerateAfterStopGuard = (
  running: boolean,
  now: () => number = Date.now
) => {
  const guard = useRef(createGenerateAfterStopGuard(now));
  const wasRunning = useRef(running);

  useLayoutEffect(() => {
    if (wasRunning.current && !running) guard.current.block();
    wasRunning.current = running;
  }, [running]);

  return {
    noteStop: useCallback(() => guard.current.block(), []),
    run: useCallback((action: () => void) => guard.current.run(action), []),
  };
};
