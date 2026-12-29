import ContextMenu from 'react-native-context-menu-view';
import * as Clipboard from 'expo-clipboard';
import { HeaderIconButton } from '@/interface/ui/value-objects';
import {
  findNativeMenuItem,
  toNativeMenuActions,
  type NativeMenuSections,
} from '@/interface/ui/components/native-menu';
import {
  TEXT_EDITOR_MENU,
  type TextEditorMenuAction,
} from '@/interface/ui/components/text-editor/text-editor-menu';
import { loomUiTokens } from '@/interface/ui/value-objects/loom-ui-tokens';

const MENU: NativeMenuSections<TextEditorMenuAction | 'reset'> = [
  ...TEXT_EDITOR_MENU,
  [
    {
      action: 'reset',
      title: 'Reset to default',
      systemIcon: 'arrow.counterclockwise',
    },
  ],
];

type BufferPromptMenuProps = {
  readonly text: string;
  readonly onClear: () => void;
  readonly onReset: () => void;
};

/** The text editor's `···` menu, with a way back to the default prompt. */
export const BufferPromptMenu = ({
  text,
  onClear,
  onReset,
}: BufferPromptMenuProps) => (
  <ContextMenu
    dropdownMenuMode
    actions={toNativeMenuActions(MENU)}
    onPress={(event) => {
      const item = findNativeMenuItem(MENU, event.nativeEvent);
      if (item?.action === 'copy') {
        void Clipboard.setStringAsync(text);
      } else if (item?.action === 'clear') {
        onClear();
      } else if (item?.action === 'reset') {
        onReset();
      }
    }}
  >
    <HeaderIconButton
      testID="buffer-prompt-menu-button"
      icon="ellipsis-horizontal"
      iconSize={loomUiTokens.header.ellipsisSize}
      accessibilityLabel="Editor menu"
    />
  </ContextMenu>
);
