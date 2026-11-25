import { Linking } from 'react-native';
import {
  FormButtonRow,
  FormSection,
  type FormIcon,
} from '@/interface/ui/components/form';

// APIKeySettingsView.swift:85-97.
const OPENROUTER_LINKS: readonly {
  readonly title: string;
  readonly icon: FormIcon;
  readonly url: string;
  readonly testID: string;
}[] = [
  {
    title: "I Don't Have A Key",
    icon: { name: 'questionmark.circle', fallback: 'help-circle-outline' },
    url: 'https://openrouter.ai/docs/api-keys',
    testID: 'connections-openrouter-link-docs',
  },
  {
    title: 'Manage Keys (openrouter.ai)',
    icon: { name: 'key.2.on.ring', fallback: 'key-outline' },
    url: 'https://openrouter.ai/settings/keys',
    testID: 'connections-openrouter-link-keys',
  },
  {
    title: 'Manage Credit Balance (openrouter.ai)',
    icon: { name: 'creditcard', fallback: 'card-outline' },
    url: 'https://openrouter.ai/credits',
    testID: 'connections-openrouter-link-credits',
  },
];

type OpenRouterKeySectionProps = {
  readonly hasStoredKey: boolean;
  readonly onEditKey: () => void;
};

/**
 * The OpenRouter section of API Keys (APIKeySettingsView.swift:85-104): edit
 * the key in a sheet, plus links out to openrouter.ai. The footer says
 * whether a key is stored, which Latent Spaces does not show.
 */
export const OpenRouterKeySection = ({
  hasStoredKey,
  onEditKey,
}: OpenRouterKeySectionProps) => (
  <FormSection
    testID="connections-openrouter"
    header="OpenRouter"
    footer={
      hasStoredKey
        ? 'A key is stored on this device.'
        : 'No key stored yet. Models through OpenRouter need one.'
    }
  >
    <FormButtonRow
      testID="connections-openrouter-edit"
      title="Edit OpenRouter API Key"
      icon={{
        name: 'rectangle.and.pencil.and.ellipsis.rtl',
        fallback: 'create-outline',
      }}
      onPress={onEditKey}
    />
    {OPENROUTER_LINKS.map((link) => (
      <FormButtonRow
        key={link.testID}
        testID={link.testID}
        title={link.title}
        icon={link.icon}
        onPress={() => void Linking.openURL(link.url)}
      />
    ))}
  </FormSection>
);
