import { fonts } from '@interface/ui/value-objects/fonts';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LoomVoice } from '@domain/value-objects';
import { SymbolIcon } from '@/interface/ui/components/SymbolIcon';
import { loomUiTokens } from '@/interface/ui/value-objects/loom-ui-tokens';
import { VOICE_APPEARANCE } from '../../voice';

type VoiceCardProps = {
  readonly voice: LoomVoice;
  readonly width: number;
  /** Tap on the circle: stop if speaking, otherwise play this voice. */
  readonly onPressPortrait: (voice: LoomVoice) => void;
};

/** One page of the voice chooser (Latent Spaces' `VoiceCard`). */
export const VoiceCard = ({
  voice,
  width,
  onPressPortrait,
}: VoiceCardProps) => {
  const appearance = VOICE_APPEARANCE[voice.name];

  return (
    <View style={[styles.page, { width }]}>
      <Pressable
        testID={`settings-voice-${voice.name.toLowerCase()}`}
        accessibilityRole="button"
        accessibilityLabel={`Play ${voice.name}`}
        onPress={() => onPressPortrait(voice)}
        style={[styles.portrait, { backgroundColor: appearance.color }]}
      >
        {/* `.resizable()` aspect-fit in 65 × 65 (LoomVoiceChooser.swift:77-81) */}
        <SymbolIcon
          {...appearance.icon}
          size={chooser.portraitIconSize}
          color={chooser.portraitIcon}
        />
      </Pressable>
      <Text style={styles.name}>{voice.name}</Text>
      {/* Calling Code in Latent Spaces; Aspen Grove ships JetBrains Mono. */}
      <Text style={styles.description}>{voice.description}</Text>
    </View>
  );
};

const chooser = loomUiTokens.voiceChooser;

const styles = StyleSheet.create({
  page: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  portrait: {
    width: chooser.portraitSize,
    height: chooser.portraitSize,
    borderRadius: chooser.portraitSize / 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: chooser.portraitBottomGap,
  },
  name: {
    fontFamily: 'Cardo-Regular',
    fontSize: chooser.nameSize,
    color: loomUiTokens.colors.primary,
    marginBottom: chooser.nameBottomGap,
  },
  description: {
    fontFamily: fonts.mono,
    fontSize: chooser.descriptionSize,
    color: loomUiTokens.settingsForm.colors.secondaryLabel,
    textAlign: 'center',
    paddingHorizontal: chooser.descriptionInset,
  },
});
