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
import { DrawCancelled } from './draw-cancelled';
import { useBufferGenerationEligibility } from './useBufferGenerationEligibility';

type ActiveRun = {
  readonly id: number;
  readonly count: number;
  readonly abort: AbortController;
  /** Stop was asked for: text freezes, but outcomes and the result still count. */
  stopped: boolean;
  /** The screen or path went away: nothing from this run may reach state. */
  disposed: boolean;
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
      if (runRef.current !== run || run.disposed) return;
      if (event.type === 'delta') {
        if (!run.stopped) setText(event.slot, event.content);
        return;
      }
      flushNow();
      dispatch({ type: 'outcome', outcome: event });
    },
    [flushNow, setText]
  );

  /**
   * Runs one claimed draw. It rejects when the draw did not run to a result,
   * so the document session never mistakes a failure for a saved draw.
   */
  const execute = useCallback(
    async (
      run: ActiveRun,
      draft: BufferDraft,
      baseLength: number
    ): Promise<GenerateBufferContinuationsResult> => {
      if (run.stopped || run.disposed) throw new DrawCancelled();
      if (!eligibility) {
        throw new Error('Choose a base model before generating.');
      }
      if (!pathId || draft.pathId !== pathId) {
        throw new Error('This buffer changed. Try again.');
      }
      const { count } = run;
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
        if (runRef.current === run && !run.disposed) {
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
        if (runRef.current === run && !run.disposed) {
          discard();
          dispatch({
            type: 'failed',
            message: error instanceof Error ? error.message : String(error),
          });
          setActiveSlot(null);
          activeSlotRef.current = null;
          setProjection(undefined);
        }
        throw error;
      } finally {
        if (runRef.current === run) runRef.current = null;
      }
    },
    [discard, eligibility, flushNow, onSlotEvent, pathId, treeId, useCases]
  );

  /**
   * Claims the next draw when Generate is pressed. The document still has to
   * settle and store its draft before `execute` runs, and Stop, leaving and
   * unmounting must be able to call the draw off during that wait.
   */
  const claim = useCallback(() => {
    if (runRef.current) return null;
    const run: ActiveRun = {
      id: ++nextRunId.current,
      count,
      abort: new AbortController(),
      stopped: false,
      disposed: false,
    };
    runRef.current = run;
    return {
      execute: (draft: BufferDraft, baseLength: number) =>
        execute(run, draft, baseLength),
      release: () => {
        if (runRef.current === run) runRef.current = null;
      },
    };
  }, [count, execute]);

  /**
   * Asks the draw to end. What streamed so far stays on screen until the
   * partial text is saved and the document reloads with it.
   */
  const stop = useCallback(() => {
    const run = runRef.current;
    if (!run || run.stopped) return;
    flushNow();
    run.stopped = true;
    for (let slot = 0; slot < run.count; slot += 1) {
      dispatch({ type: 'stopRequested', slot });
    }
    run.abort.abort();
  }, [flushNow]);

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
        run.disposed = true;
        run.abort.abort();
      }
      discard();
    },
    [discard, pathId]
  );

  return {
    claim,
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
