import { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useAppServices } from '@interface/composition';
import { AppTextInput } from '@/interface/ui/components/AppTextInput';
import { KeyboardDoneBar } from '@/interface/ui/components/KeyboardDoneBar';
import { formText } from '@/interface/ui/components/form';
import { useKeyboardAccessoryId } from '@/interface/ui/components/useKeyboardAccessoryId';
import { AppScreen } from '@/interface/ui/value-objects';
import { loomUiTokens } from '@/interface/ui/value-objects/loom-ui-tokens';
import { toMessageTextStyle } from '../message-list/message-text-style';
import { useDialogueDisplayPreferences } from '../useDialogueDisplayPreferences';

const editor = loomUiTokens.textEditorSheet;
// Pushed under the navigation bar, the first line's glyphs start 128 pt from
// the screen top (measured, shot 44): 9 pt closer than in the sheet.
const PUSHED_TEXT_TOP_GAP = editor.textTopGap - 9;

export type TreeTextEditorProps = {
  /** Null while it loads. */
  readonly text: string | null;
  readonly onChangeText: (text: string) => void;
  readonly error: string | null;
  readonly placeholder?: string;
  readonly autoFocus?: boolean;
  /** Ids: `<prefix>-screen`, `<prefix>-input`. */
  readonly testIDPrefix: string;
};

/**
 * Latent Spaces' `FullScreenTextEditor`, pushed: one long text in the loom
 * font with a keyboard "Done". Used for a tree's system message and a
 * buffer's base mode prompt.
 */
export const TreeTextEditor = ({
  text,
  onChangeText,
  error,
  placeholder,
  autoFocus = false,
  testIDPrefix,
}: TreeTextEditorProps) => {
  const accessoryId = useKeyboardAccessoryId(`${testIDPrefix}-keyboard`);
  const { repositories } = useAppServices();
  const { preferences } = useDialogueDisplayPreferences({
    userPreferencesRepo: repositories.userPreferencesRepo,
  });
  const textStyle = useMemo(
    () => toMessageTextStyle(preferences),
    [preferences]
  );

  return (
    <AppScreen testID={`${testIDPrefix}-screen`} style={styles.screen}>
      {text === null ? null : (
        <>
          <AppTextInput
            testID={`${testIDPrefix}-input`}
            value={text}
            onChangeText={onChangeText}
            placeholder={placeholder}
            autoFocus={autoFocus}
            multiline
            scrollEnabled
            inputAccessoryViewID={accessoryId}
            style={[styles.defaultFont, textStyle, styles.input]}
          />
          <KeyboardDoneBar nativeID={accessoryId} />
        </>
      )}
      {error ? (
        <Text style={[formText.footer, styles.error]}>{error}</Text>
      ) : null}
    </AppScreen>
  );
};

const styles = StyleSheet.create({
  screen: {
    backgroundColor: loomUiTokens.settingsForm.colors.background,
  },
  // `loadLoomFont()` falls back to Cardo; a TextInput has no such default.
  defaultFont: {
    fontFamily: 'Cardo-Regular',
  },
  input: {
    flex: 1,
    color: loomUiTokens.colors.primary,
    textAlignVertical: 'top',
    paddingHorizontal: editor.textInset,
    paddingTop: PUSHED_TEXT_TOP_GAP,
  },
  error: {
    color: loomUiTokens.colors.destructive,
    paddingHorizontal: editor.textInset,
    paddingBottom: 12,
  },
});
