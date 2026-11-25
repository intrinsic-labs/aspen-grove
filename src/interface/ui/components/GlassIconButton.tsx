import { Pressable, StyleSheet } from 'react-native';
import { GlassView } from 'expo-glass-effect';
import type { SFSymbol } from 'expo-symbols';
import { loomUiTokens } from '../value-objects/loom-ui-tokens';
import { SymbolIcon, type SymbolFallback } from './SymbolIcon';

type GlassIconButtonProps = {
  readonly symbol: SFSymbol;
  readonly fallback: SymbolFallback;
  readonly iconSize: number;
  readonly size: number;
  readonly accessibilityLabel: string;
  /** Omit inside a ContextMenu (dropdownMenuMode), which takes the press. */
  readonly onPress?: () => void;
  readonly testID?: string;
};

/**
 * A round glass toolbar button, as iOS 26 draws a sheet's toolbar icons
 * (`chevron.left`, `ellipsis`).
 */
export const GlassIconButton = ({
  symbol,
  fallback,
  iconSize,
  size,
  accessibilityLabel,
  onPress,
  testID,
}: GlassIconButtonProps) => (
  <Pressable
    testID={testID}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    hitSlop={6}
    style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
  >
    <GlassView
      glassEffectStyle="regular"
      colorScheme="dark"
      isInteractive
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <SymbolIcon
        name={symbol}
        fallback={fallback}
        size={iconSize}
        color={loomUiTokens.colors.primary}
      />
    </GlassView>
  </Pressable>
);

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
