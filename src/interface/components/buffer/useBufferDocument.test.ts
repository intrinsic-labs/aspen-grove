import { useBufferDocument, bufferReadOnly } from './useBufferDocument';
import { act, renderHook } from '@interface/test-support/render-hook';
import { bufferOpenFixture } from '@infrastructure/persistence/watermelon/repositories/buffer-open-fixture';
import { StoreBufferDraftUseCase } from '@application/use-cases/StoreBufferDraftUseCase';
import { pillChoice } from './buffer-choice-pill';
import { BufferDocumentSession } from './buffer-document-session';
import { previewFromPassages } from './buffer-passages-document';
import { createCompositionBarrier } from './composition-barrier';
import { useAppServices } from '@interface/composition';
import type { LoomTree } from '@domain/entities';

jest.mock('@interface/composition', () => ({ useAppServices: jest.fn() }));

test('only ready real documents and fixtures accept typing', () => {
  const ready = {
    enabled: true,
    status: 'ready' as const,
    commandRunning: false,
    recoveryPending: false,
  };
  expect(bufferReadOnly(ready)).toBe(false);
  expect(bufferReadOnly({ ...ready, status: 'loading' })).toBe(true);
  expect(bufferReadOnly({ ...ready, status: 'error' })).toBe(true);
  expect(bufferReadOnly({ ...ready, commandRunning: true })).toBe(true);
  expect(bufferReadOnly({ ...ready, recoveryPending: true })).toBe(true);
  expect(
    bufferReadOnly({
      enabled: false,
      status: 'loading',
      commandRunning: true,
      recoveryPending: true,
    })
  ).toBe(false);
});

test.each(['discard', 'keep'])(
  'recovery locks typing until %s succeeds',
  async (action) => {
    const f = await bufferOpenFixture();
    const store = new StoreBufferDraftUseCase(f.bufferDraftStore);
    const services = {
      useCases: {
        openBufferDocumentUseCase: f.open,
        commitBufferChangesUseCase: f.commit,
        switchBufferPathUseCase: f.switchPath,
        storeBufferDraftUseCase: store,
      },
    };
    (useAppServices as jest.Mock).mockReturnValue(services);
    const barrier = createCompositionBarrier({ requestEnd() {} });
    const mount = () =>
      renderHook(
        () =>
          useBufferDocument({ id: f.treeId } as LoomTree, barrier, true, {
            settle: async () => {},
          }),
        undefined
      );
    const earlier = new BufferDocumentSession({ ...f, drafts: store });
    const { opened } = await earlier.load();
    await earlier.save({
      ...previewFromPassages(opened.passages).index.document,
      tail: [{ author: 'human', text: 'draft' }],
    });
    jest
      .spyOn(f.commit, 'execute')
      .mockRejectedValueOnce(new Error('disk busy'));
    const next = mount();
    try {
      await act(async () => {});
      expect(next.result.current.recovery?.text).toBe('draft');
      expect(next.result.current.readOnly).toBe(true);
      await act(() =>
        action === 'discard'
          ? next.result.current.dismissRecovery()
          : next.result.current.keepRecovery()
      );
      expect(next.result.current.recovery).toBeNull();
      expect(next.result.current.readOnly).toBe(false);
      expect(next.result.current.doc.index.length).toBe(
        action === 'discard' ? 0 : 5
      );
    } finally {
      await next.unmount();
    }
  }
);

const mountCommand = async (
  settle: () => Promise<void>,
  seed?: (f: Awaited<ReturnType<typeof bufferOpenFixture>>) => Promise<void>
) => {
  const f = await bufferOpenFixture();
  await seed?.(f);
  (useAppServices as jest.Mock).mockReturnValue({
    useCases: {
      openBufferDocumentUseCase: f.open,
      commitBufferChangesUseCase: f.commit,
      switchBufferPathUseCase: f.switchPath,
      storeBufferDraftUseCase: new StoreBufferDraftUseCase(f.bufferDraftStore),
    },
  });
  const barrier = createCompositionBarrier({ requestEnd() {} });
  const hook = renderHook(
    () =>
      useBufferDocument(
        { id: f.treeId } as LoomTree,
        barrier,
        true,
        {
          settle,
        },
        true
      ),
    undefined
  );
  await act(async () => {});
  return { ...hook, f };
};

test('a switch waits for accepted web edits before it snapshots', async () => {
  let release!: () => void;
  const settle = jest.fn(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      })
  );
  const { result, f, unmount } = await mountCommand(settle);
  const command = jest
    .spyOn(BufferDocumentSession.prototype, 'switchTo')
    .mockResolvedValue({ kind: 'nothing' });
  try {
    let switched!: Promise<boolean>;
    await act(() => {
      switched = result.current.switchTo({
        kind: 'branch',
        position: 0,
        nodeId: f.treeId,
      });
    });
    expect(command).not.toHaveBeenCalled();
    expect(result.current.readOnly).toBe(true);
    expect(settle).toHaveBeenCalledTimes(1);
    await act(async () => {
      result.current.sink.onChanges(
        [{ start: 0, end: 0, inserted: 'last characters' }],
        15
      );
      release();
      expect(await switched).toBe(true);
    });
    expect(command.mock.calls[0][0].tail).toEqual([
      { author: 'human', text: 'last characters' },
    ]);
  } finally {
    command.mockRestore();
    await unmount();
  }
});

test('a settle timeout fails the command and keeps the text', async () => {
  const { result, unmount } = await mountCommand(async () => {
    throw new Error('Editor timed out');
  });
  try {
    await act(() =>
      result.current.onReplace({ start: 0, end: 0, inserted: 'keep me' })
    );
    await act(async () => {
      expect(await result.current.commit()).toBe(false);
    });
    expect(result.current.notice).toMatch(/timed out/i);
    expect(result.current.latest().index.document.tail).toEqual([
      { author: 'human', text: 'keep me' },
    ]);
    expect(result.current.readOnly).toBe(false);
  } finally {
    await unmount();
  }
});

test('Android tap selects the first version pill and switching keeps it there', async () => {
  const { result, unmount } = await mountCommand(
    async () => {},
    async (f) => {
      const first = await f.addNode('first', {
        parents: [f.root],
        onPath: true,
      });
      const other = await f.addNode('replacement', {
        parents: [f.root],
        editedFrom: first,
      });
      await f.addNode(' last', { parents: [first, other], onPath: true });
    }
  );
  try {
    await act(() =>
      result.current.sink.onCaretMoved({ anchor: 8, head: 8 }, true)
    );
    expect(pillChoice(result.current.choices)).toBeUndefined();
    await act(() =>
      result.current.sink.onCaretMoved({ anchor: 3, head: 3 }, true)
    );
    const pill = pillChoice(result.current.choices);
    expect(pill?.label).toBe('Version 1 of 2');
    await act(async () => {
      expect(await result.current.switchTo(pill!.set.entries[1].action)).toBe(
        true
      );
    });
    expect(result.current.loadCaret).toBe(0);
    expect(pillChoice(result.current.choices)?.label).toBe('Version 2 of 2');
  } finally {
    await unmount();
  }
});

test.each(['fails', 'succeeds'])(
  'a draw that %s settles the editor once, with the typing intact',
  async (outcome) => {
    const { result, f, unmount } = await mountCommand(async () => {});
    try {
      await act(() =>
        result.current.onReplace({ start: 0, end: 0, inserted: 'keep me' })
      );
      expect(result.current.doc.hold).toBeDefined();
      const { epoch } = result.current;
      const settled = jest.fn();
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      let drawing!: Promise<boolean>;
      await act(() => {
        drawing = result.current.generate(async (draft) => {
          await gate;
          if (outcome === 'fails') throw new Error('model unreachable');
          await f.commit.execute({ treeId: f.treeId, pathId: f.pathId, draft });
        }, settled);
      });
      expect(result.current.generating).toBe(true);
      expect(result.current.settlement).toBe(0);
      await act(async () => {
        release();
        expect(await drawing).toBe(outcome === 'succeeds');
      });
      expect(settled).toHaveBeenCalledTimes(1);
      expect(result.current.settlement).toBe(1);
      expect(result.current.doc.hold).toBeUndefined();
      expect(result.current.generating).toBe(false);
      expect(result.current.readOnly).toBe(false);
      expect(result.current.epoch).toBe(epoch);
      expect(result.current.doc.index.length).toBe('keep me'.length);
      expect(result.current.dirty).toBe(outcome === 'fails');
    } finally {
      await unmount();
    }
  }
);
