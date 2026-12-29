import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FormSheetHeader } from '@/interface/ui/components/form';
import { loomUiTokens } from '@/interface/ui/value-objects/loom-ui-tokens';
import { OnboardingButton } from '../../../onboarding/OnboardingButton';
import { PROVIDER_PRIVACY_LINKS } from '../provider-key-config';
import { AI_SHARING_NOTICE } from './ai-sharing-copy';

type AiSharingConsentProps = {
  /** The agreement couldn't be saved. */
  readonly error: string | null;
  readonly onAgree: () => void;
  readonly onDecline: () => void;
};

/**
 * The app's one consent step, inside the key sheet before the first
 * provider key. Asher wanted it to read like terms and conditions: plain
 * paragraphs, no icons, Cancel in the bar and one Agree button. The text
 * scrolls, so large type keeps Agree in reach.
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
        title={AI_SHARING_NOTICE.title}
        leading={{
          label: 'Cancel',
          onPress: onDecline,
          testID: 'ai-sharing-cancel',
        }}
      />
      <ScrollView style={styles.fill} contentContainerStyle={styles.content}>
        {AI_SHARING_NOTICE.paragraphs.map((paragraph) => (
          <Text key={paragraph} style={styles.text}>
            {paragraph}
          </Text>
        ))}
        <View>
          <Text style={styles.text}>{AI_SHARING_NOTICE.policies}</Text>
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
    paddingTop: 24,
    paddingBottom: 16,
  },
  text: {
    fontSize: 15,
    lineHeight: 22,
    color: loomUiTokens.colors.primary,
  },
  // Tall enough to tap: 11 pt above and below the 22 pt line.
  link: {
    color: loomUiTokens.colors.accentColor,
    paddingVertical: 11,
  },
  error: {
    color: loomUiTokens.colors.destructive,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
});
