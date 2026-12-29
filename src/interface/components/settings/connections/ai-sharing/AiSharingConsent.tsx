import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FormSheetHeader } from '@/interface/ui/components/form';
import { GlassIconButton } from '@/interface/ui/components/GlassIconButton';
import { SymbolIcon } from '@/interface/ui/components/SymbolIcon';
import { loomUiTokens } from '@/interface/ui/value-objects/loom-ui-tokens';
import { OnboardingButton } from '../../../onboarding/OnboardingButton';
import { PROVIDER_PRIVACY_LINKS } from '../provider-key-config';
import { AI_SHARING_NOTICE } from './ai-sharing-copy';

const { aiSharing, colors, settingsForm, sheetHeader } = loomUiTokens;

type AiSharingConsentProps = {
  /** The agreement couldn't be saved. */
  readonly error: string | null;
  readonly onAgree: () => void;
  readonly onDecline: () => void;
};

/**
 * The app's one consent step, inside the key sheet before the first
 * provider key. It reads like terms and conditions: one icon over the
 * title, plain paragraphs, the policy links, a close button in the bar and
 * one Agree button. The text scrolls, so large type keeps Agree in reach.
 */
export const AiSharingConsent = ({
  error,
  onAgree,
  onDecline,
}: AiSharingConsentProps) => {
  const insets = useSafeAreaInsets();
  return (
    <View testID="ai-sharing-consent" style={styles.fill}>
      <FormSheetHeader
        leading={
          <GlassIconButton
            testID="ai-sharing-cancel"
            icon="close"
            iconSize={aiSharing.closeIconSize}
            size={sheetHeader.buttonHeight}
            accessibilityLabel="Cancel"
            onPress={onDecline}
          />
        }
      />
      <ScrollView style={styles.fill} contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <SymbolIcon
            name="server.rack"
            fallback="server-outline"
            size={aiSharing.iconSize}
            color={colors.accentColor}
          />
          <Text accessibilityRole="header" style={styles.title}>
            {AI_SHARING_NOTICE.title}
          </Text>
          <Text style={[styles.text, styles.required]}>
            {AI_SHARING_NOTICE.required}
          </Text>
        </View>
        {AI_SHARING_NOTICE.paragraphs.map((paragraph) => (
          <Text key={paragraph} style={styles.text}>
            {paragraph}
          </Text>
        ))}
        <View>
          <Text style={[styles.text, styles.policies]}>
            {AI_SHARING_NOTICE.policies}
          </Text>
          {PROVIDER_PRIVACY_LINKS.map((link) => (
            <Text
              key={link.provider}
              testID={`ai-sharing-privacy-${link.provider}`}
              accessibilityRole="link"
              onPress={() => void Linking.openURL(link.url)}
              style={[styles.text, styles.link]}
            >
              {link.title}
            </Text>
          ))}
        </View>
      </ScrollView>
      {error ? (
        <Text testID="ai-sharing-error" style={[styles.text, styles.error]}>
          {error}
        </Text>
      ) : null}
      <View style={{ paddingBottom: insets.bottom }}>
        <OnboardingButton
          testID="ai-sharing-agree"
          label={AI_SHARING_NOTICE.agree}
          prominent
          onPress={onAgree}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    gap: 16,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
  },
  heading: {
    alignItems: 'center',
    gap: 8,
    paddingBottom: 8,
  },
  title: {
    fontFamily: 'Cardo-Regular',
    fontSize: aiSharing.titleSize,
    color: colors.primary,
    textAlign: 'center',
  },
  required: {
    color: settingsForm.colors.secondaryLabel,
    textAlign: 'center',
  },
  text: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.primary,
  },
  policies: {
    paddingBottom: 8,
  },
  // Tall enough to tap: 11 pt above and below the 22 pt line.
  link: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: settingsForm.colors.separator,
    color: colors.accentColor,
    paddingVertical: 11,
  },
  error: {
    color: colors.destructive,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
});
