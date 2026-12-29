import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ULID } from '@domain/value-objects';
import {
  FormButtonRow,
  FormLinkRow,
  FormSection,
  formText,
} from '@/interface/ui/components/form';
import { ModelBrowserList } from '../models/ModelBrowserList';
import { PROVIDER_LABELS } from '../models/provider-options';
import { SettingsScreenScaffold } from '../settings/SettingsScreenScaffold';
import { FormCheckRow } from '../settings/agents/editor/FormCheckRow';
import { useBufferModel } from './useBufferModel';
import { isBufferPreviewEnabled } from './buffer-preview-flag';
import { AppScreen } from '@/interface/ui/value-objects';

const BufferModelContent = () => {
  const { treeId } = useLocalSearchParams<{ treeId?: string }>();
  const router = useRouter();
  const model = useBufferModel(treeId as ULID | undefined);

  const select = useCallback(
    (modelId: string) => {
      void model.select(modelId).then((saved) => saved && router.back());
    },
    [model, router]
  );

  if (!model.loaded) {
    return (
      <SettingsScreenScaffold testID="buffer-model-screen" loading>
        {null}
      </SettingsScreenScaffold>
    );
  }

  if (!model.provider) {
    return (
      <SettingsScreenScaffold testID="buffer-model-screen">
        <FormSection
          testID="buffer-model-empty"
          footer="Add a provider’s key or set up LM Studio in Settings → Connections to choose a model."
        >
          <FormLinkRow
            title="Connections"
            onPress={() => router.push('/settings/connections')}
          />
        </FormSection>
      </SettingsScreenScaffold>
    );
  }

  const header = (
    <>
      <FormSection
        header="Provider"
        footer={model.selectedName ? `Using ${model.selectedName}.` : undefined}
      >
        {model.providers.map((provider) => (
          <FormCheckRow
            key={provider}
            testID={`buffer-model-provider-${provider}`}
            title={PROVIDER_LABELS[provider]}
            selected={provider === model.provider}
            onPress={() => model.chooseProvider(provider)}
          />
        ))}
        <FormButtonRow
          testID="buffer-model-refresh"
          title="Refresh Models"
          disabled={model.loading || model.saving}
          onPress={() => void model.refresh()}
        />
      </FormSection>
      <FormSection footer="Chat models read this first, so they carry on your text instead of replying to it. Base models don’t need it.">
        <FormLinkRow
          testID="buffer-model-prompt"
          title="Base Mode Prompt"
          onPress={() =>
            router.push({
              pathname: '/tree/[treeId]/buffer-prompt',
              params: { treeId: treeId ?? '' },
            })
          }
        />
      </FormSection>
    </>
  );

  const message = model.error
    ? { testID: 'buffer-model-error', text: model.error }
    : !model.loading && model.options.length === 0
      ? {
          testID: 'buffer-model-empty',
          text: 'This provider lists no models.',
        }
      : null;
  const status = message ? (
    <View testID={message.testID} style={styles.status}>
      <Text style={[formText.footer, styles.center]}>{message.text}</Text>
    </View>
  ) : undefined;

  return (
    <ModelBrowserList
      screenTestID="buffer-model-screen"
      testIDPrefix="buffer-model"
      provider={model.provider}
      options={model.options}
      loading={model.loading}
      error={null}
      currentId={model.currentId}
      onOpen={select}
      onUseCustom={select}
      rowsOpenPage={false}
      header={header}
      emptyComponent={status}
    />
  );
};

const BufferModelScreen = () =>
  isBufferPreviewEnabled() ? (
    <BufferModelContent />
  ) : (
    <AppScreen testID="buffer-model-unavailable">{null}</AppScreen>
  );

export default BufferModelScreen;

const styles = StyleSheet.create({
  // As the shared list's own status line: centred footer text below the cards.
  status: { marginTop: 24, paddingHorizontal: 16 },
  center: { textAlign: 'center' },
});
