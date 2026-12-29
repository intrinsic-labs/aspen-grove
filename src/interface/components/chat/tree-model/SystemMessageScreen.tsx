import { useLayoutEffect } from 'react';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import type { ULID } from '@domain/value-objects';
import { SystemMessageMenu } from './SystemMessageMenu';
import { TreeTextEditor } from './TreeTextEditor';
import { useTreeSystemMessage } from './useTreeSystemMessage';

/**
 * Latent Spaces' `FullScreenTextEditor` titled "System Message", pushed from
 * Model Settings (TreeModelSettingsView.swift:193-200): the text in the loom
 * font, focused as it opens, a `···` menu (Copy text, Clear
 * text) trailing, and a keyboard "Done".
 */
const SystemMessageScreen = () => {
  const { treeId } = useLocalSearchParams<{ treeId: string }>();
  const navigation = useNavigation();
  const { text, onChangeText, error } = useTreeSystemMessage(
    treeId as ULID | undefined
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <SystemMessageMenu text={text ?? ''} onClear={() => onChangeText('')} />
      ),
    });
  }, [navigation, onChangeText, text]);

  return (
    <TreeTextEditor
      text={text}
      onChangeText={onChangeText}
      error={error}
      autoFocus
      testIDPrefix="tree-system-message"
    />
  );
};

export default SystemMessageScreen;
