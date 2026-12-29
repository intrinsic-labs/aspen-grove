import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router/react-navigation';
import type { Agent, RoutableProvider } from '@domain/entities';
import type { ULID } from '@domain/value-objects';
import { useAppServices } from '@interface/composition';
import { bufferModelTokenCap } from './buffer-model-options';
import { loadBufferConnections } from './load-buffer-connections';
import { PROVIDER_LABELS } from '../models/provider-options';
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

const noModelReason = 'Choose a model to generate.';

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
      const connections = await loadBufferConnections({
        adapters,
        repositories,
      });
      if (
        !agent ||
        !provider ||
        !modelId ||
        !connections.providers.includes(provider)
      ) {
        setEligibility(null);
        setDisabledReason(
          agent && provider && modelId
            ? `Connect ${PROVIDER_LABELS[provider]} again, or choose another model.`
            : noModelReason
        );
        return;
      }
      setEligibility({
        agent,
        provider,
        maxTokens: bufferModelTokenCap(agent.configuration),
        ...(provider === 'lmstudio'
          ? { lmstudioEndpoint: connections.lmStudioEndpoint }
          : {}),
      });
      setDisabledReason('');
    } catch {
      setEligibility(null);
      setDisabledReason('This buffer’s model couldn’t be read.');
    }
  }, [adapters, repositories, treeId]);

  useFocusEffect(
    useCallback(() => {
      void loadEligibility();
    }, [loadEligibility])
  );

  return { eligibility, disabledReason };
};
