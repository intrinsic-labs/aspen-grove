import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router/react-navigation';
import type { Agent, RoutableProvider } from '@domain/entities';
import type { ULID } from '@domain/value-objects';
import { useAppServices } from '@interface/composition';
import {
  bufferModelTokenCap,
  loadEligibleBufferModelOptions,
} from './buffer-model-options';
import {
  bufferModelIdFromRef,
  bufferProviderFromModelRef,
} from './buffer-model-providers';

export type BufferGenerationEligibility = {
  readonly agent: Agent;
  readonly provider: RoutableProvider;
  readonly maxTokens: number;
  readonly lmstudioEndpoint?: string;
};

const noModelReason = 'Choose a verified base model to generate.';

export const useBufferGenerationEligibility = (treeId: ULID) => {
  const { adapters, repositories } = useAppServices();
  const [eligibility, setEligibility] =
    useState<BufferGenerationEligibility | null>(null);
  const [disabledReason, setDisabledReason] = useState(noModelReason);

  const loadEligibility = useCallback(async () => {
    try {
      const tree = await repositories.treeRepo.findById(treeId);
      const agent = tree?.defaultModelAgentId
        ? await repositories.agentRepo.findById(tree.defaultModelAgentId)
        : null;
      const provider = bufferProviderFromModelRef(agent?.modelRef);
      const modelId = bufferModelIdFromRef(agent?.modelRef);
      if (!agent || !provider || !modelId) throw new Error(noModelReason);
      const options = await loadEligibleBufferModelOptions(
        provider,
        adapters,
        false
      );
      if (!options.some((option) => option.id === modelId)) {
        throw new Error(noModelReason);
      }
      const preferences = await repositories.userPreferencesRepo.get();
      setEligibility({
        agent,
        provider,
        maxTokens: bufferModelTokenCap(agent.configuration),
        ...(provider === 'lmstudio'
          ? { lmstudioEndpoint: preferences.lmstudioSettings.endpoint }
          : {}),
      });
      setDisabledReason('');
    } catch (error) {
      setEligibility(null);
      setDisabledReason(
        error instanceof Error && error.message !== noModelReason
          ? 'The selected base model is unavailable.'
          : noModelReason
      );
    }
  }, [adapters, repositories, treeId]);

  useFocusEffect(
    useCallback(() => {
      void loadEligibility();
    }, [loadEligibility])
  );

  return { eligibility, disabledReason };
};
