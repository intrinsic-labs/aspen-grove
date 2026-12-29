import { useCallback, useState } from 'react';
import {
  baseModePrompt,
  DEFAULT_BASE_MODE_PROMPT,
} from '@application/services/buffer/base-mode';
import type { ULID } from '@domain/value-objects';
import { useTreeSystemMessage } from '../chat/tree-model/useTreeSystemMessage';

/**
 * A buffer's base mode prompt, kept in the tree's system message. Blank means
 * the default, so a buffer that never changed it follows the app's default as
 * that improves; clearing the text shows a blank page until the screen closes.
 */
export const useBaseModePrompt = (treeId: ULID | undefined) => {
  const {
    text: stored,
    onChangeText: store,
    error,
  } = useTreeSystemMessage(treeId);
  const [edited, setEdited] = useState<string | null>(null);

  const onChangeText = useCallback(
    (next: string) => {
      setEdited(next);
      store(next === DEFAULT_BASE_MODE_PROMPT ? '' : next);
    },
    [store]
  );

  return {
    text: edited ?? (stored === null ? null : baseModePrompt(stored)),
    onChangeText,
    reset: useCallback(
      () => onChangeText(DEFAULT_BASE_MODE_PROMPT),
      [onChangeText]
    ),
    error,
  };
};
