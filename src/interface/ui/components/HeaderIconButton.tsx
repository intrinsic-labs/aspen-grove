import { Pressable, StyleSheet } from 'react-native';
import type { SFSymbol } from 'expo-symbols';
import { useAspenGroveTheme } from '@/interface/hooks/useAspenGroveTheme';
import { SymbolIcon, type SymbolFallback } from './SymbolIcon';

type HeaderIconButtonProps = {
  /** The SF Symbol Latent Spaces' toolbar draws (`slider.horizontal.3`). */
  readonly symbol: SFSymbol;
  readonly fallback: SymbolFallback;
  readonly accessibilityLabel: string;
  /**
   * Omit when the button is wrapped by a ContextMenu (dropdownMenuMode),
   * which handles the press itself.
   */
  readonly onPress?: () => void;
  readonly iconSize?: number;
  readonly disabled?: boolean;
  /** Forwarded to the host Pressable for Detox/Maestro. */
  readonly testID?: string;
};

/**
 * Circular icon button used in screen headers. Keep this aligned with the
 * native-looking controls on the individual loom tree screen.
 */
export const HeaderIconButton = ({
  symbol,
  fallback,
  accessibilityLabel,
  onPress,
  iconSize = 22,
  disabled,
  testID,
}: HeaderIconButtonProps) => {
  const { colors } = useAspenGroveTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.button,
        { opacity: disabled ? 0.4 : pressed ? 0.65 : 1 },
      ]}
    >
      <SymbolIcon
        name={symbol}
        fallback={fallback}
        size={iconSize}
        color={colors.primary}
      />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    height: 36,
    width: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
