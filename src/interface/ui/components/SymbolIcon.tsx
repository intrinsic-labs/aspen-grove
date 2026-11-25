import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {
  SymbolView,
  type SFSymbol,
  type SymbolScale,
  type SymbolType,
  type SymbolWeight,
} from 'expo-symbols';
import { isValidElement, type ComponentProps, type ReactElement } from 'react';

export type IoniconName = ComponentProps<typeof Ionicons>['name'];
type MciName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * What draws where SF Symbols don't exist (Android, web): an Ionicons name,
 * a Material Community glyph, or an element of its own.
 */
export type SymbolFallback =
  IoniconName | { readonly mci: MciName } | ReactElement;

/** An SF Symbol and its fallback, as data (a row's icon, a voice's). */
export type SymbolGlyph = {
  readonly name: SFSymbol;
  readonly fallback: SymbolFallback;
};

type SymbolIconProps = SymbolGlyph & {
  /**
   * The glyph's frame, in points. The symbol aspect-fits it, so a round or
   * square symbol is about this wide; a text style's symbol is about 1.17×
   * its point size (`.title2`, 22 pt, is about 26).
   */
  readonly size: number;
  /** The tint; with `palette`, `colors` draws instead. */
  readonly color: string;
  readonly weight?: SymbolWeight;
  readonly scale?: SymbolScale;
  readonly type?: SymbolType;
  /** `palette` layers, primary first (a `.fill` symbol's cut-out, then its fill). */
  readonly colors?: readonly string[];
  readonly testID?: string;
};

const renderFallback = (
  fallback: SymbolFallback,
  size: number,
  color: string
) => {
  if (isValidElement(fallback)) {
    return fallback;
  }
  return typeof fallback === 'string' ? (
    <Ionicons name={fallback} size={size} color={color} />
  ) : (
    <MaterialCommunityIcons name={fallback.mci} size={size} color={color} />
  );
};

/**
 * An SF Symbol, as Latent Spaces draws it, with a vector-icon fallback
 * where SF Symbols don't exist.
 */
export const SymbolIcon = ({
  name,
  fallback,
  size,
  color,
  weight,
  scale,
  type,
  colors,
  testID,
}: SymbolIconProps) => (
  <SymbolView
    testID={testID}
    name={name}
    // A tint repaints a palette symbol in one color, so palette goes without.
    tintColor={type === 'palette' ? undefined : color}
    colors={colors ? [...colors] : undefined}
    weight={weight}
    scale={scale}
    type={type}
    size={size}
    style={{ width: size, height: size }}
    fallback={renderFallback(fallback, size, color)}
  />
);
