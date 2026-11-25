import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SetupStatus } from '@application/services/onboarding';
import type { Tag } from '@domain/entities';
import { SymbolIcon } from '@/interface/ui/components/SymbolIcon';
import { AppText } from '@/interface/ui/value-objects';
import { loomUiTokens } from '@/interface/ui/value-objects/loom-ui-tokens';
import { SetupHint } from '../setup/SetupHint';

const form = loomUiTokens.settingsForm;

type HomeListHeaderProps = {
  readonly setupStatus: SetupStatus | null;
  readonly activeTag: Tag | null;
  readonly onClearTag: () => void;
  readonly error: string | null;
  /** Ready to start a tree, and there are none yet (no filter on). */
  readonly noTrees: boolean;
};

/** Home's empty state once a tree can start: where the first one begins. */
export const NO_TREES_HINT =
  'No trees yet. Write a first message below to begin one.';

/**
 * What sits above Home's tree card, all Aspen Grove's own: the setup hint
 * until a tree can start, the tag the list is filtered by, and an error.
 * Renders nothing in the usual case, as Latent Spaces has nothing there;
 * with no trees at all, one line says how the first one starts.
 */
export const HomeListHeader = ({
  setupStatus,
  activeTag,
  onClearTag,
  error,
  noTrees,
}: HomeListHeaderProps) => {
  const showSetup = setupStatus !== null && setupStatus !== 'ready';
  const showEmpty = !showSetup && noTrees;
  if (!showSetup && !showEmpty && !activeTag && !error) {
    return null;
  }

  return (
    <View style={styles.container}>
      {showSetup ? (
        <SetupHint
          status={setupStatus}
          testIDPrefix="home"
          style={styles.setup}
        />
      ) : null}
      {showEmpty ? (
        <AppText
          testID="home-empty-hint"
          variant="meta"
          tone="secondary"
          style={[styles.setup, styles.centered]}
        >
          {NO_TREES_HINT}
        </AppText>
      ) : null}
      {error ? (
        <AppText
          testID="home-error"
          variant="meta"
          tone="accent"
          style={styles.error}
        >
          {error}
        </AppText>
      ) : null}
      {activeTag ? (
        <View testID="home-tag-filter" style={styles.tagRow}>
          <Text style={styles.tagText} numberOfLines={1}>
            Tagged “{activeTag.name}”
          </Text>
          <Pressable
            testID="home-tag-filter-clear"
            accessibilityRole="button"
            accessibilityLabel="Show all trees"
            hitSlop={10}
            onPress={onClearTag}
          >
            <SymbolIcon
              name="xmark.circle.fill"
              fallback="close-circle"
              size={form.headerTextSize}
              color={form.colors.secondaryLabel}
            />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: form.sectionInset,
    gap: 16,
  },
  setup: {
    paddingTop: 8,
  },
  centered: {
    textAlign: 'center',
  },
  error: {
    textAlign: 'center',
  },
  // An inset-grouped section header (as Settings draws them).
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: form.rowPaddingHorizontal,
  },
  tagText: {
    flexShrink: 1,
    fontSize: form.headerTextSize,
    lineHeight: form.headerLineHeight,
    fontWeight: '600',
    color: form.colors.secondaryLabel,
  },
});
