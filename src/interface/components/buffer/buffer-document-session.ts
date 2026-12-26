import type {
  BufferDraft,
  BufferSwitchAction,
} from '@application/services/buffer/buffer-draft';
import { DrawCancelled } from './draw-cancelled';
import {
  indexDocument,
  type BufferDocument,
} from '@application/services/buffer/document-ranges';
import { draftFromDocument } from '@application/services/buffer/draft-from-document';
import { reserveBufferDraft } from '@application/services/buffer/reserve-buffer-draft';
import {
  recoveryText,
  settleStoredDraft,
} from '@application/services/buffer/settle-stored-draft';
import type { CommitBufferChangesUseCase } from '@application/use-cases/CommitBufferChangesUseCase';
import type {
  OpenBufferDocumentUseCase,
  OpenedBufferDocument,
} from '@application/use-cases/OpenBufferDocumentUseCase';
import type { StoreBufferDraftUseCase } from '@application/use-cases/StoreBufferDraftUseCase';
import type { SwitchBufferPathUseCase } from '@application/use-cases/SwitchBufferPathUseCase';
import { createULID, type ULID } from '@domain/value-objects';

export type BufferSessionDeps = {
  readonly treeId: ULID;
  readonly open: Pick<OpenBufferDocumentUseCase, 'execute'>;
  readonly commit: Pick<CommitBufferChangesUseCase, 'execute'>;
  readonly switchPath: Pick<SwitchBufferPathUseCase, 'execute'>;
  readonly drafts: Pick<StoreBufferDraftUseCase, 'put' | 'discard'>;
  readonly newId?: () => ULID;
  readonly now?: () => number;
};

/** An unsaved draft that could not be replayed, kept in the store for the user. */
export type BufferRecovery = {
  readonly draft: BufferDraft;
  readonly reason: 'conflicted' | 'failed';
  readonly message: string;
  /** The document with the draft applied, for "Copy unsaved text". */
  readonly text: string;
};

export type BufferLoad = {
  readonly opened: OpenedBufferDocument;
  readonly recovery?: BufferRecovery;
};

export type BufferCommandResult =
  | { readonly kind: 'done'; readonly opened: OpenedBufferDocument }
  /** Nothing was written: a commit with nothing typed, or a draw called off. */
  | { readonly kind: 'nothing' }
  /** The typed text stays on screen and in the store. */
  | { readonly kind: 'failed'; readonly message: string };

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Whether a draw that threw had already saved the typing. Its commit names
 * the path's head; once the draw itself lands the head names the draw, and
 * the typing shows as the draft's reserved versions. With nothing typed there
 * is nothing to lose, so any move of the path is worth showing.
 */
const typingLanded = (
  probe: OpenedBufferDocument,
  opened: OpenedBufferDocument,
  draft: BufferDraft
): boolean =>
  probe.headOperationId === draft.operationId ||
  draft.nodeIds.some((id) => probe.graph.nodesById.has(id)) ||
  (draft.edits.length === 0 &&
    draft.workingTail === '' &&
    probe.revision !== opened.revision);

/**
 * One open buffer tree and the draft behind it. It is plain TypeScript so the
 * hooks stay thin: it opens the stored path, replays what an earlier session
 * left, keeps the typing as a reserved draft, and saves it through the 4b
 * commands. Everything runs one after another, so a late `save` can never
 * undo a command that finished before it.
 */
export class BufferDocumentSession {
  private current: OpenedBufferDocument | undefined;
  private reserved: BufferDraft | undefined;
  private recovering = false;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly deps: BufferSessionDeps) {}

  get opened(): OpenedBufferDocument | undefined {
    return this.current;
  }

  /** Opens the tree, replaying a stored draft first. */
  load(): Promise<BufferLoad> {
    return this.enqueue(async () => {
      const { treeId, open, commit } = this.deps;
      let opened = await open.execute({ treeId });
      let recovery: BufferRecovery | undefined;
      const outcome = await settleStoredDraft(opened.storedDraft, (draft) =>
        commit.execute({ treeId, pathId: opened.pathId, draft })
      );
      if (outcome.kind === 'applied') opened = await open.execute({ treeId });
      if (outcome.kind === 'recover') {
        recovery = {
          draft: outcome.draft,
          reason: outcome.reason,
          message: outcome.message,
          text: recoveryText(outcome.draft, opened.passages),
        };
      }
      this.current = opened;
      this.reserved = undefined;
      this.recovering = recovery !== undefined;
      return { opened, recovery };
    });
  }

  /**
   * Stores the typing as the recovery draft, or clears it when the document
   * is back to what was opened. It never writes a version. While a recovery
   * draft is waiting for the user it is left alone.
   */
  save(document: BufferDocument): Promise<void> {
    return this.enqueue(async () => {
      const opened = this.current;
      if (!opened || this.recovering) return;
      const draft = await this.prepare(opened, document);
      if (draft) {
        await this.deps.drafts.put(draft);
        this.reserved = draft;
      } else if (this.reserved) {
        await this.discardReserved(opened);
      }
    });
  }

  /**
   * Whether `document` holds typing that is not a saved version. A recovery
   * draft waiting for the user is already in the store, so it is not "unsaved".
   */
  isDirty(document: BufferDocument): boolean {
    const opened = this.current;
    if (!opened || this.recovering) return false;
    return draftFromDocument(opened, document, { keepEmpty: false }) !== null;
  }

  /** Commits the typing as new versions. Nothing typed commits nothing. */
  commit(document: BufferDocument): Promise<BufferCommandResult> {
    return this.enqueue(() => this.command(document));
  }

  /** Commits the typing, then switches to the chosen branch or version. */
  switchTo(
    document: BufferDocument,
    action: BufferSwitchAction
  ): Promise<BufferCommandResult> {
    return this.enqueue(() => this.command(document, action));
  }

  /**
   * Reserves the exact flushed draft, lets the generation use case commit and
   * extend it, then reopens the path. The callback owns inference; this session
   * only keeps it serialized with saves and switches.
   */
  generate(
    document: BufferDocument,
    execute: (draft: BufferDraft, baseLength: number) => Promise<unknown>
  ): Promise<BufferCommandResult> {
    return this.enqueue(async () => {
      const opened = this.current;
      if (!opened || this.recovering) {
        return {
          kind: 'failed',
          message: 'Unsaved text needs attention first',
        };
      }
      let draft: BufferDraft | null = null;
      try {
        draft = await this.prepare(opened, document, undefined, true);
        if (!draft) throw new Error('Could not snapshot this buffer.');
        await this.deps.drafts.put(draft);
        this.reserved = draft;
        await execute(draft, indexDocument(document).length);
        return await this.settled();
      } catch (error) {
        if (error instanceof DrawCancelled) return { kind: 'nothing' };
        return this.failed(error, draft, typingLanded);
      }
    });
  }

  /** The user gave up the recovery draft: clear it and resume saving. */
  dismissRecovery(): Promise<void> {
    return this.enqueue(async () => {
      const opened = this.current;
      if (!opened || !this.recovering) return;
      await this.discardReserved(opened);
      this.recovering = false;
    });
  }

  private async discardReserved(opened: OpenedBufferDocument): Promise<void> {
    await this.deps.drafts.discard(opened.treeId, opened.pathId);
    this.reserved = undefined;
  }

  private enqueue<T>(run: () => Promise<T>): Promise<T> {
    const next = this.queue.catch(() => undefined).then(run);
    this.queue = next;
    return next;
  }

  private prepare(
    opened: OpenedBufferDocument,
    document: BufferDocument,
    action?: BufferSwitchAction,
    keepEmpty = false
  ): Promise<BufferDraft | null> {
    const text = draftFromDocument(opened, document, {
      keepEmpty: keepEmpty || action !== undefined,
    });
    if (!text) return Promise.resolve(null);
    return reserveBufferDraft(opened.graph, opened.path, text, {
      newId: this.deps.newId ?? createULID,
      now: this.deps.now ?? Date.now,
      selections: opened.selections,
      action,
      previous: this.reserved,
      isCommitted: (operationId) => opened.headOperationId === operationId,
    });
  }

  private async command(
    document: BufferDocument,
    action?: BufferSwitchAction
  ): Promise<BufferCommandResult> {
    const opened = this.current;
    if (!opened || this.recovering)
      return { kind: 'failed', message: 'Unsaved text needs attention first' };
    const { treeId, pathId } = opened;
    let draft: BufferDraft | null = null;
    try {
      draft = await this.prepare(opened, document, action);
      if (!draft) {
        if (this.reserved) await this.discardReserved(opened);
        return { kind: 'nothing' };
      }
      // The draft and its switch are stored before the command runs, so a
      // lost acknowledgement replays exactly this command on the next open.
      await this.deps.drafts.put(draft);
      this.reserved = draft;
      await (action
        ? this.deps.switchPath.execute({ treeId, pathId, draft, action })
        : this.deps.commit.execute({ treeId, pathId, draft }));
      return await this.settled();
    } catch (error) {
      return this.failed(error, draft);
    }
  }

  private async settled(): Promise<BufferCommandResult> {
    const opened = await this.deps.open.execute({ treeId: this.deps.treeId });
    this.current = opened;
    this.reserved = undefined;
    return { kind: 'done', opened };
  }

  /**
   * A command that threw may still have committed (the batch landed, the
   * acknowledgement did not). The path itself says so: its first row names the
   * last operation. Otherwise the text stays, in the store and on screen.
   */
  private async failed(
    error: unknown,
    draft: BufferDraft | null,
    landed: typeof typingLanded = (probe, _opened, sent) =>
      probe.headOperationId === sent.operationId
  ): Promise<BufferCommandResult> {
    try {
      const probe = await this.deps.open.execute({
        treeId: this.deps.treeId,
      });
      if (draft && this.current && landed(probe, this.current, draft)) {
        this.current = probe;
        // The command landed. Keep the reservation if cleanup needs another save.
        await this.discardReserved(probe).catch(() => undefined);
        return { kind: 'done', opened: probe };
      }
      // Remember what is stored now, so a later reservation can tell.
      if (this.current)
        this.current = {
          ...this.current,
          headOperationId: probe.headOperationId,
        };
    } catch {
      // Keep what was opened; the message below is the one that matters.
    }
    return { kind: 'failed', message: messageOf(error) };
  }
}
