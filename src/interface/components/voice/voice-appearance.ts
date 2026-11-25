import type { LoomVoiceName } from '@domain/value-objects';
import type { SymbolGlyph } from '../../ui/components/SymbolIcon';
import { loomUiTokens } from '../../ui/value-objects/loom-ui-tokens';

export type VoiceAppearance = {
  readonly color: string;
  /** The voice's SF Symbol, and the closest Ionicons glyph elsewhere. */
  readonly icon: SymbolGlyph;
};

/** How each character voice looks (LoomVoice.swift's color and sfSymbol). */
export const VOICE_APPEARANCE: Readonly<
  Record<LoomVoiceName, VoiceAppearance>
> = {
  Jefferson: {
    color: loomUiTokens.colors.voiceJefferson,
    icon: { name: 'cup.and.saucer.fill', fallback: 'cafe' },
  },
  Lily: {
    color: loomUiTokens.colors.voiceLily,
    icon: { name: 'sun.max.fill', fallback: 'sunny' },
  },
  Eve: {
    color: loomUiTokens.colors.green,
    icon: { name: 'leaf.fill', fallback: 'leaf' },
  },
};
