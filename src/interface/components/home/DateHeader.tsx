import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useAspenGroveTheme } from '@/interface/hooks/useAspenGroveTheme';
import {
  SymbolIcon,
  type SymbolGlyph,
} from '@/interface/ui/components/SymbolIcon';
import { loomUiTokens } from '@/interface/ui/value-objects/loom-ui-tokens';
import {
  greetingText,
  headerDateText,
  timeOfDaySymbol,
  type TimeOfDaySymbol,
} from './greeting';

const tokens = loomUiTokens.home;
// `.secondary` in dark mode: the system secondaryLabel.
const SECONDARY = loomUiTokens.settingsForm.colors.secondaryLabel;

// DateHeaderView.swift `getTimeIcon` (63-69); the nearest Material
// Community glyphs where SF Symbols don't exist.
const SYMBOL_GLYPHS: Record<TimeOfDaySymbol, SymbolGlyph> = {
  sun: { name: 'sun.max.fill', fallback: { mci: 'weather-sunny' } },
  'cloud-sun': {
    name: 'cloud.sun.fill',
    fallback: { mci: 'weather-partly-cloudy' },
  },
  'moon-stars': { name: 'moon.stars.fill', fallback: { mci: 'weather-night' } },
  'moon-zzz': { name: 'moon.zzz.fill', fallback: { mci: 'power-sleep' } },
};

type DateHeaderProps = {
  readonly displayName: string | null;
};

/**
 * Latent Spaces' `DateHeaderView`: the time-of-day greeting in Cardo 36,
 * then the date with its symbol in the mono face, both centered. The time is
 * read again whenever Home comes back into view.
 */
export const DateHeader = ({ displayName }: DateHeaderProps) => {
  const { colors } = useAspenGroveTheme();
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
    }, [])
  );

  return (
    <View style={styles.container}>
      {/* The padding sits on a wrapper, not the Text: Android fits the font
          to the view's full size, padding included, so a padded Text keeps
          a size too big for its lines and clips the last word. */}
      <View style={styles.greetingBox}>
        <Text
          testID="home-greeting"
          accessibilityRole="header"
          // Two lines, as Latent Spaces' "Welcome to Loom." fits: "Welcome
          // to Aspen Grove." is wider, so it shrinks a little rather than wrap.
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[styles.greeting, { color: colors.primary }]}
        >
          {greetingText(now, displayName)}
        </Text>
      </View>
      <View testID="home-date" style={styles.dateLine}>
        <View style={styles.icon}>
          <SymbolIcon
            {...SYMBOL_GLYPHS[timeOfDaySymbol(now)]}
            size={tokens.dateLine.iconSize}
            color={SECONDARY}
          />
        </View>
        <Text style={[styles.dateText, { color: SECONDARY }]}>
          {headerDateText(now)}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  greetingBox: {
    alignSelf: 'stretch',
    paddingTop: tokens.greeting.paddingTop,
    paddingBottom: tokens.greeting.paddingBottom,
    paddingHorizontal: 16,
    // Shrinking to fit also tightens the lines; hold the two-line block's
    // height so the date and the list stay where Latent Spaces has them.
    minHeight:
      tokens.greeting.paddingTop +
      tokens.greeting.lineHeight * 2 +
      tokens.greeting.paddingBottom,
  },
  greeting: {
    fontFamily: 'Cardo-Regular',
    fontSize: tokens.greeting.fontSize,
    lineHeight: tokens.greeting.lineHeight,
    textAlign: 'center',
  },
  dateLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.dateLine.iconGap,
    paddingBottom: tokens.dateLine.paddingBottom,
  },
  icon: {
    paddingHorizontal: tokens.dateLine.iconPaddingHorizontal,
  },
  dateText: {
    fontFamily: tokens.dateLine.fontFamily,
    fontSize: tokens.dateLine.fontSize,
    lineHeight: tokens.dateLine.lineHeight,
  },
});
