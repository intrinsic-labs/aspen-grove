import type { BufferDraft } from '@application/services/buffer/buffer-draft';
import type { ContinuationSlotListener } from '@application/services/dialogue-continuation';
import type { ULID } from '@domain/value-objects';
import { act, renderHook } from '@interface/test-support/render-hook';
import { useAppServices } from '@interface/composition';
import {
  bufferSlotStatusLabel,
  primaryBufferSlot,
} from './buffer-generation-state';
import { DrawCancelled } from './draw-cancelled';
import { useBufferGeneration } from './useBufferGeneration';

jest.mock('@interface/composition', () => ({ useAppServices: jest.fn() }));
jest.mock('expo-router/react-navigation', () => ({
  useFocusEffect: (effect: () => void | (() => void)) =>
    require('react').useEffect(effect, [effect]),
}));

const id = (suffix: string) => `01TEST00000000000000000${suffix}` as ULID;
const treeId = id('001');
const pathId = id('002');
const agentId = id('003');
const nodeId = id('004');

const draft: BufferDraft = {
  treeId,
  pathId,
  ownerAgentId: id('005'),
  expectedSequence: [nodeId],
  expectedRevision: 1,
  operationId: id('006'),
  nodeIds: [],
  edgeIds: [],
  edits: [],
  workingTail: '',
};

const services = (execute: jest.Mock) => ({
  repositories: {
    continuationCountRepo: { get: async () => 3, set: async () => {} },
    treeRepo: {
      findById: async () => ({ id: treeId, defaultModelAgentId: agentId }),
    },
    agentRepo: {
      findById: async () => ({
        id: agentId,
        type: 'model',
        modelRef: 'lmstudio:mock-base',
        configuration: { maxTokens: 77 },
      }),
    },
    userPreferencesRepo: {
      get: async () => ({
        lmstudioSettings: { endpoint: 'http://localhost:1235' },
      }),
    },
  },
  adapters: {
    openRouterCatalog: { getModels: async () => [] },
    providerRegistry: {
      getLMStudioAdapter: () => ({
        fetchModels: async () => [
          {
            id: 'mock-base',
            publisher: 'mock',
            connectionEndpoint: 'http://localhost:1235',
            displayName: 'Writing fixture (base)',
            type: 'llm',
            state: 'loaded',
            maxContextLength: 4096,
            sizeBytes: 1,
          },
        ],
      }),
    },
  },
  useCases: { generateBufferContinuationsUseCase: { execute } },
});

type Hook = {
  readonly result: { current: ReturnType<typeof useBufferGeneration> };
};
/** Generate as the screen presses it: claim the draw, run it, let it go. */
const draw = async (hook: Hook, of: BufferDraft, baseLength: number) => {
  const claimed = hook.result.current.claim();
  if (!claimed) throw new Error('A draw is already claimed.');
  return claimed.execute(of, baseLength).finally(claimed.release);
};

test('slow slot zero remains primary', () => {
  expect(
    primaryBufferSlot([
      { slot: 0, status: 'streaming', text: 'slow' },
      { slot: 1, status: 'done', text: 'fast', nodeId },
    ])
  ).toBe(0);
});

test('slot zero failed selects lowest survivor', () => {
  expect(
    primaryBufferSlot([
      { slot: 0, status: 'error', text: '', error: 'failed' },
      { slot: 1, status: 'done', text: 'one', nodeId },
      { slot: 2, status: 'done', text: 'two', nodeId: id('007') },
    ])
  ).toBe(1);
});

test('a stopped slot reads as stopped, not failed', () => {
  const label = bufferSlotStatusLabel({
    slot: 0,
    status: 'cancelled',
    text: 'partial text',
    nodeId,
  });
  expect(label).toBe('stopped');
  expect(label).not.toBe('failed');
});

test('failed draw leaves prose writable', async () => {
  const execute = jest.fn(async (input) => {
    input.onSlotEvent({ type: 'error', slot: 0, message: 'nope' });
    return {
      sourceNodeId: nodeId,
      slots: [{ type: 'error', slot: 0, message: 'nope' }],
    };
  });
  (useAppServices as jest.Mock).mockReturnValue(services(execute));
  const hook = renderHook(
    ({ path }: { path?: ULID }) => useBufferGeneration(treeId, path),
    { path: pathId }
  );
  try {
    await act(async () => {});
    await act(async () => {
      await draw(hook, draft, 12);
    });
    expect(hook.result.current.running).toBe(false);
    expect(hook.result.current.projection).toBeUndefined();
  } finally {
    await hook.unmount();
  }
});

test('Stop keeps the streamed text, drops late deltas and offers the saved partial', async () => {
  let listener!: ContinuationSlotListener;
  let finish!: (value: unknown) => void;
  const execute = jest.fn((input) => {
    listener = input.onSlotEvent;
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  (useAppServices as jest.Mock).mockReturnValue(services(execute));
  const hook = renderHook(() => useBufferGeneration(treeId, pathId), undefined);
  try {
    await act(async () => {});
    let running!: Promise<unknown>;
    await act(() => {
      running = draw(hook, draft, 6);
    });
    await act(() =>
      listener({ type: 'delta', slot: 0, delta: ' part', content: ' part' })
    );
    await act(() => hook.result.current.stop());
    await act(() =>
      listener({
        type: 'delta',
        slot: 0,
        delta: ' late',
        content: ' part late',
      })
    );
    expect(hook.result.current.projection?.text).toBe(' part');
    expect(hook.result.current.running).toBe(true);
    expect(JSON.stringify(hook.result.current.slots)).not.toContain(
      'interrupted'
    );
    await act(async () => {
      const outcome = {
        type: 'cancelled' as const,
        slot: 0,
        saved: { nodeId: id('008') } as never,
      };
      listener(outcome);
      finish({ sourceNodeId: nodeId, slots: [outcome] });
      await running;
    });
    expect(hook.result.current.running).toBe(false);
    expect(hook.result.current.slots[0]).toMatchObject({
      status: 'cancelled',
      nodeId: id('008'),
    });
    await act(() => {
      expect(hook.result.current.selectSlot(0)).toBe(true);
    });
  } finally {
    await hook.unmount();
  }
});

test('a sibling switch drops late callbacks and slots stay ordered', async () => {
  let listener!: ContinuationSlotListener;
  let finish!: (value: unknown) => void;
  const execute = jest.fn((input) => {
    listener = input.onSlotEvent;
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  (useAppServices as jest.Mock).mockReturnValue(services(execute));
  const hook = renderHook(
    ({ path }: { path?: ULID }) => useBufferGeneration(treeId, path),
    { path: pathId }
  );
  try {
    await act(async () => {});
    let running!: Promise<unknown>;
    await act(() => {
      running = draw(hook, draft, 6);
    });
    await hook.rerender({ path: id('099') });
    await act(() =>
      listener({ type: 'delta', slot: 2, delta: 'late', content: 'late' })
    );
    expect(hook.result.current.projection).toBeUndefined();
    expect(hook.result.current.slots.map((slot) => slot.slot)).toEqual([
      0, 1, 2,
    ]);
    await act(async () => {
      finish({ sourceNodeId: nodeId, slots: [] });
      await running;
    });
  } finally {
    await hook.unmount();
  }
});

test("the tree's token cap reaches generation", async () => {
  const execute = jest.fn(async () => ({ sourceNodeId: nodeId, slots: [] }));
  (useAppServices as jest.Mock).mockReturnValue(services(execute));
  const hook = renderHook(() => useBufferGeneration(treeId, pathId), undefined);
  try {
    await act(async () => {});
    await act(async () => {
      await draw(hook, draft, 6);
    });
    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({ count: 3, maxTokens: 77 })
    );
  } finally {
    await hook.unmount();
  }
});

test('a draw that throws rejects, so its caller cannot take it for saved', async () => {
  const execute = jest.fn(async () => {
    throw new Error('model unreachable');
  });
  (useAppServices as jest.Mock).mockReturnValue(services(execute));
  const hook = renderHook(() => useBufferGeneration(treeId, pathId), undefined);
  try {
    await act(async () => {});
    await act(async () => {
      await expect(draw(hook, draft, 6)).rejects.toThrow('model unreachable');
    });
    expect(hook.result.current.running).toBe(false);
    expect(hook.result.current.projection).toBeUndefined();
    await act(async () => {
      await expect(
        draw(hook, { ...draft, pathId: id('099') }, 6)
      ).rejects.toThrow('This buffer changed');
    });
    expect(execute).toHaveBeenCalledTimes(1);
  } finally {
    await hook.unmount();
  }
});

test.each(['Stop', 'leaving'])(
  '%s before the draw begins calls it off without asking the model',
  async (how) => {
    const execute = jest.fn();
    (useAppServices as jest.Mock).mockReturnValue(services(execute));
    const hook = renderHook(
      () => useBufferGeneration(treeId, pathId),
      undefined
    );
    await act(async () => {});
    const claimed = hook.result.current.claim()!;
    expect(hook.result.current.claim()).toBeNull();
    if (how === 'Stop') await act(() => hook.result.current.stop());
    else await hook.unmount();
    await expect(claimed.execute(draft, 6)).rejects.toBeInstanceOf(
      DrawCancelled
    );
    expect(execute).not.toHaveBeenCalled();
    if (how === 'Stop') {
      claimed.release();
      expect(hook.result.current.claim()).not.toBeNull();
      await hook.unmount();
    }
  }
);
