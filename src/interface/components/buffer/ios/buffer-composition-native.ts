import { requireOptionalNativeModule } from 'expo';

/** Sent when the buffer editor's text view gains or loses marked text. */
export const COMPOSITION_CHANGE_EVENT = 'onCompositionChange';

/** The local module in `modules/buffer-composition` (iOS only). */
export interface BufferCompositionNative {
  currentText(): Promise<string | null>;
  addListener(
    event: typeof COMPOSITION_CHANGE_EVENT,
    listener: (event: { readonly composing: boolean }) => void
  ): { remove(): void };
  /** Commits the marked text and ends the composition; resolves whether one was open. */
  endComposition(): Promise<boolean>;
  /** Enables offset correction while an ephemeral model suffix is growing. */
  setStreamingTail(active: boolean): Promise<void>;
  /** Records whether streaming should follow the end, plus the reader's offset. */
  setTailFollowing(following: boolean, offsetY: number): Promise<void>;
}

/** Null on Android, in Jest and in a build without the module. */
export const bufferCompositionNative =
  requireOptionalNativeModule<BufferCompositionNative>('BufferComposition');
