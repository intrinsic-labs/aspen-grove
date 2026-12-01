import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { BufferDraft } from '@application/services/buffer/buffer-draft';
import type {
  ContinuationSlotEvent,
  ContinuationSlotOutcome,
} from '@application/services/dialogue-continuation';
import type { GenerateBufferContinuationsResult } from '@application/use-cases/GenerateBufferContinuationsUseCase';
import type { ULID } from '@domain/value-objects';
import { useAppServices } from '@interface/composition';
import {
  initialParallelSlotsState,
  parallelSlotsReducer,
} from '../chat/parallel/parallel-slots-state';
import { describeSlotFailure } from '../chat/parallel/describe-slot-failure';
import { useBufferedSlotText } from '../chat/parallel/useBufferedSlotText';
import { useContinuationCount } from '../chat/parallel/useContinuationCount';
import { primaryBufferSlot, slotByIndex } from './buffer-generation-state';
import { useBufferGenerationEligibility } from './useBufferGenerationEligibility';

type ActiveRun = {
  readonly id: number;
  readonly abort: AbortController;
  acceptEvents: boolean;
};

export const useBufferGeneration = (treeId: ULID, pathId: ULID | undefined) => {
  const { repositories, useCases } = useAppServices();
  const { count, setCount } = useContinuationCount(
    repositories.continuationCountRepo
  );
  const { eligibility, disabledReason } =
    useBufferGenerationEligibility(treeId);
  const [state, dispatch] = useReducer(
    parallelSlotsReducer,
    initialParallelSlotsState
  );
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const activeSlotRef = useRef<number | null>(null);
  const [projection, setProjection] = useState<{
    readonly draw: number;
    readonly slot: number;
    readonly sequence: number;
    readonly baseLength: number;
    readonly text: string;
  }>();
  const projectionRef = useRef({
    draw: 0,
    sequence: 0,
    baseLength: 0,
    texts: new Map<number, string>(),
  });
  const runRef = useRef<ActiveRun | null>(null);
  const nextRunId = useRef(0);
  const { setText, flushNow, discard } = useBufferedSlotText((texts) => {
    dispatch({ type: 'text', texts });
    texts.forEach((text, slot) => projectionRef.current.texts.set(slot, text));
    const slot = activeSlotRef.current;
    const text =
      slot === null ? undefined : projectionRef.current.texts.get(slot);
    if (slot !== null && text !== undefined) {
      const sequence = ++projectionRef.current.sequence;
      setProjection({
        draw: projectionRef.current.draw,
        slot,
        sequence,
        baseLength: projectionRef.current.baseLength,
        text,
      });
    }
  });

  const onSlotEvent = useCallback(
    (run: ActiveRun, event: ContinuationSlotEvent) => {
      if (runRef.current !== run || !run.acceptEvents) return;
      if (event.type === 'delta') {
        setText(event.slot, event.content);
        return;
      }
      flushNow();
      dispatch({ type: 'outcome', outcome: event });
    },
    [flushNow, setText]
  );

  const generate = useCallback(
    async (
      draft: BufferDraft,
      baseLength: number
    ): Promise<GenerateBufferContinuationsResult | null> => {
      if (
        !pathId ||
        draft.pathId !== pathId ||
        !eligibility ||
        runRef.current
      ) {
        return null;
      }
      const run: ActiveRun = {
        id: ++nextRunId.current,
        abort: new AbortController(),
        acceptEvents: true,
      };
      runRef.current = run;
      discard();
      projectionRef.current = {
        draw: run.id,
        sequence: 0,
        baseLength,
        texts: new Map(),
      };
      setProjection(undefined);
      setActiveSlot(0);
      activeSlotRef.current = 0;
      dispatch({
        type: 'start',
        sourceNodeId: draft.expectedSequence.at(-1) ?? treeId,
        count,
      });
      try {
        const result =
          await useCases.generateBufferContinuationsUseCase.execute({
            treeId,
            pathId,
            ownerAgentId: draft.ownerAgentId,
            draft,
            count,
            maxTokens: eligibility.maxTokens,
            signal: run.abort.signal,
            onSlotEvent: (event) =>
              onSlotEvent(
                run,
                describeSlotFailure(event, {
                  provider: eligibility.provider,
                  lmstudioEndpoint: eligibility.lmstudioEndpoint,
                })
              ),
          });
        if (runRef.current === run && run.acceptEvents) {
          flushNow();
          dispatch({ type: 'finished' });
          const primary = primaryBufferSlot(result.slots.map(toSlotView));
          setActiveSlot(primary);
          activeSlotRef.current = primary;
          const text =
            primary === null
              ? undefined
              : projectionRef.current.texts.get(primary);
          if (primary === null || text === undefined) {
            setProjection(undefined);
          } else {
            setProjection({
              draw: run.id,
              slot: primary,
              sequence: ++projectionRef.current.sequence,
              baseLength,
              text,
            });
          }
        }
        return result;
      } catch (error) {
        if (runRef.current === run && run.acceptEvents) {
          discard();
          dispatch({
            type: 'failed',
            message: error instanceof Error ? error.message : String(error),
          });
          setActiveSlot(null);
          activeSlotRef.current = null;
          setProjection(undefined);
        }
        return null;
      } finally {
        if (runRef.current === run) runRef.current = null;
      }
    },
    [
      count,
      discard,
      eligibility,
      flushNow,
      onSlotEvent,
      pathId,
      treeId,
      useCases,
    ]
  );

  const stop = useCallback(() => {
    const run = runRef.current;
    if (!run) return;
    run.acceptEvents = false;
    run.abort.abort();
    discard();
    for (const slot of state.slots) {
      if (slot.status === 'streaming' || slot.status === 'stopping') {
        dispatch({
          type: 'outcome',
          outcome: { type: 'cancelled', slot: slot.slot },
        });
      }
    }
    dispatch({ type: 'finished' });
    setActiveSlot(null);
    activeSlotRef.current = null;
    setProjection(undefined);
  }, [discard, state.slots]);

  const selectSlot = useCallback(
    (slot: number): boolean => {
      const selected = slotByIndex(state.slots, slot);
      if (state.phase !== 'settled' || !selected?.nodeId) return false;
      setActiveSlot(slot);
      activeSlotRef.current = slot;
      return true;
    },
    [state.phase, state.slots]
  );
  const clearProjection = useCallback(() => setProjection(undefined), []);

  useEffect(
    () => () => {
      const run = runRef.current;
      if (run) {
        run.acceptEvents = false;
        run.abort.abort();
      }
      discard();
    },
    [discard, pathId]
  );

  return {
    generate,
    stop,
    running: state.phase === 'running',
    slots: state.slots,
    activeSlot,
    projection,
    selectSlot,
    clearProjection,
    count,
    setCount,
    canGenerate: eligibility !== null && pathId !== undefined,
    disabledReason,
  };
};

const toSlotView = (outcome: ContinuationSlotOutcome) => ({
  slot: outcome.slot,
  status:
    outcome.type === 'done'
      ? ('done' as const)
      : outcome.type === 'interrupted'
        ? ('interrupted' as const)
        : outcome.type,
  text: '',
  ...((outcome.type === 'done' || outcome.type === 'interrupted') && {
    nodeId: outcome.nodeId,
  }),
  ...(outcome.type === 'cancelled' && outcome.saved
    ? { nodeId: outcome.saved.nodeId }
    : {}),
});
