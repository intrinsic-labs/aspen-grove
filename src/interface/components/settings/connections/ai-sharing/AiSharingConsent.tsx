import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  FormButtonRow,
  FormSection,
  formText,
} from '@/interface/ui/components/form';
import { loomUiTokens } from '@/interface/ui/value-objects/loom-ui-tokens';
import { OnboardingItemRow } from '../../../onboarding/intro/OnboardingItemRow';
import { OnboardingButton } from '../../../onboarding/OnboardingButton';
import { PROVIDER_PRIVACY_LINKS } from '../provider-key-config';
import { AI_SHARING_POINTS } from './ai-sharing-copy';

const onboarding = loomUiTokens.onboarding;
const tree = onboarding.tree;

type AiSharingConsentProps = {
  /** The agreement couldn't be saved. */
  readonly error: string | null;
  readonly onAgree: () => void;
  readonly onDecline: () => void;
};

/**
 * The app's one consent step, inside the key sheet before the first
 * provider key: what is sent, to whom, and every provider's privacy policy.
 * It takes the look of the first tree's tips. The text scrolls, so large
 * type and small screens keep both buttons in reach.
 */
export const AiSharingConsent = ({
  error,
  onAgree,
  onDecline,
}: AiSharingConsentProps) => {
  const insets = useSafeAreaInsets();
  return (
    <View testID="ai-sharing-consent" style={styles.fill}>
      <ScrollView style={styles.fill} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            AI Providers
          </Text>
          <Text style={styles.subtitle}>Where your text goes</Text>
        </View>
        <View style={styles.items}>
          {AI_SHARING_POINTS.map((point) => (
            <OnboardingItemRow
              key={point.icon}
              icon={point.icon}
              text={point.text}
            />
          ))}
        </View>
        <FormSection style={styles.links}>
          {PROVIDER_PRIVACY_LINKS.map((link) => (
            <FormButtonRow
              key={link.provider}
              testID={`ai-sharing-privacy-${link.provider}`}
              title={link.title}
              icon={link.icon}
              onPress={() => void Linking.openURL(link.url)}
            />
          ))}
        </FormSection>
      </ScrollView>
      {error ? (
        <Text testID="ai-sharing-error" style={[formText.footer, styles.error]}>
          {error}
        </Text>
      ) : null}
      <View style={{ paddingBottom: insets.bottom }}>
        <OnboardingButton
          testID="ai-sharing-agree"
          label="Agree and Continue"
          prominent
          onPress={onAgree}
        />
        <View style={styles.decline}>
          <OnboardingButton
            testID="ai-sharing-not-now"
            label="Not Now"
            prominent={false}
            onPress={onDecline}
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    paddingTop: 40,
    paddingBottom: 16,
  },
  header: {
    alignItems: 'center',
  },
  title: {
    fontFamily: 'Cardo-Regular',
    fontSize: tree.titleSize,
    lineHeight: tree.titleLineHeight,
    color: loomUiTokens.colors.primary,
  },
  subtitle: {
    fontFamily: tree.subtitleFontFamily,
    fontSize: loomUiTokens.onboarding.button.textSize,
    lineHeight: tree.subtitleLineHeight,
    color: tree.subtitleColor,
    textAlign: 'center',
    paddingHorizontal: onboarding.page.paddingHorizontal,
  },
  items: {
    gap: 22,
    marginTop: 28,
    paddingHorizontal: onboarding.page.paddingHorizontal,
  },
  links: {
    marginTop: 28,
    marginHorizontal: 16,
  },
  error: {
    color: loomUiTokens.colors.destructive,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  // The two capsules' margins would leave 32 pt between them.
  decline: {
    marginTop: -20,
  },
});
