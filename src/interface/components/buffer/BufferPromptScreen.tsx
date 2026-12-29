import { useLayoutEffect } from 'react';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import type { ULID } from '@domain/value-objects';
import { AppScreen } from '@/interface/ui/value-objects';
import { TreeTextEditor } from '../chat/tree-model/TreeTextEditor';
import { isBufferPreviewEnabled } from './buffer-preview-flag';
import { BufferPromptMenu } from './BufferPromptMenu';
import { useBaseModePrompt } from './useBaseModePrompt';

/** The buffer's base mode prompt: the default to read, change or restore. */
const BufferPromptContent = () => {
  const { treeId } = useLocalSearchParams<{ treeId?: string }>();
  const navigation = useNavigation();
  const { text, onChangeText, reset, error } = useBaseModePrompt(
    treeId as ULID | undefined
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <BufferPromptMenu
          text={text ?? ''}
          onClear={() => onChangeText('')}
          onReset={reset}
        />
      ),
    });
  }, [navigation, onChangeText, reset, text]);

  return (
    <TreeTextEditor
      text={text}
      onChangeText={onChangeText}
      error={error}
      placeholder="Left blank, the default prompt is used."
      testIDPrefix="buffer-prompt"
    />
  );
};

const BufferPromptScreen = () =>
  isBufferPreviewEnabled() ? (
    <BufferPromptContent />
  ) : (
    <AppScreen testID="buffer-prompt-unavailable">{null}</AppScreen>
  );

export default BufferPromptScreen;
