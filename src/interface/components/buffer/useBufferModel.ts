import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router/react-navigation';
import { describeProviderError } from '@application/services/llm';
import { isUsableTreeModelAgent } from '@application/services/resolve-tree-model-agent';
import type { Agent, SelectableProvider } from '@domain/entities';
import { parseModelRef, type ULID } from '@domain/value-objects';
import { useAppServices } from '@interface/composition';
import { toErrorMessage } from '../chat/error-message';
import { markTreeModelChanged } from '../chat/tree-model/tree-model-change-store';
import { bufferModelTokenCap } from './buffer-model-options';
import {
  bufferModelIdFromRef,
  bufferProviderFromModelRef,
  initialBufferModelProvider,
} from './buffer-model-providers';
import { loadBufferConnections } from './load-buffer-connections';
import { fetchModelOptions, type ModelOption } from '../models/model-options';

const NO_OPTIONS: readonly ModelOption[] = [];

type TreeModel = {
  readonly agent: Agent | null;
  readonly provider: SelectableProvider | null;
  readonly id: string | null;
};

const EMPTY_TREE_MODEL: TreeModel = { agent: null, provider: null, id: null };

/**
 * The buffer's model choice: any model of any connected provider. Selecting
 * writes only the tree-owned model agent.
 */
export const useBufferModel = (treeId: ULID | undefined) => {
  const { adapters, repositories, useCases } = useAppServices();
  const [providers, setProviders] = useState<readonly SelectableProvider[]>([]);
  const [provider, setProviderState] = useState<SelectableProvider | null>(
    null
  );
  const [treeModel, setTreeModel] = useState<TreeModel>(EMPTY_TREE_MODEL);
  const [options, setOptions] = useState<readonly ModelOption[]>(NO_OPTIONS);
  const [settledFor, setSettledFor] = useState<SelectableProvider | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  const loadTreeAndConnections = useCallback(async () => {
    if (!treeId) {
      setLoaded(true);
      return;
    }
    try {
      const [tree, { providers: connected }] = await Promise.all([
        repositories.treeRepo.findById(treeId),
        loadBufferConnections({ adapters, repositories }),
      ]);
      const agent = tree?.defaultModelAgentId
        ? await repositories.agentRepo.findById(tree.defaultModelAgentId)
        : null;
      const usable = isUsableTreeModelAgent(agent, treeId) ? agent : null;
      const currentProvider = bufferProviderFromModelRef(usable?.modelRef);
      setProviders(connected);
      setTreeModel({
        agent: usable,
        provider: currentProvider,
        id: bufferModelIdFromRef(usable?.modelRef),
      });
      setProviderState((chosen) =>
        chosen && connected.includes(chosen)
          ? chosen
          : initialBufferModelProvider(currentProvider, connected)
      );
    } catch (caught) {
      setProviders([]);
      setProviderState(null);
      setTreeModel(EMPTY_TREE_MODEL);
      setError(toErrorMessage(caught));
    } finally {
      setLoaded(true);
    }
  }, [adapters, repositories, treeId]);

  useFocusEffect(
    useCallback(() => {
      void loadTreeAndConnections();
    }, [loadTreeAndConnections])
  );

  const loadCatalog = useCallback(
    async (forceRefresh = false) => {
      if (!provider) return;
      const request = ++latestRequest.current;
      setLoading(true);
      setError(null);
      try {
        const next = await fetchModelOptions(adapters, provider, forceRefresh);
        if (request === latestRequest.current) {
          setOptions(next);
          setSettledFor(provider);
        }
      } catch (caught) {
        if (request === latestRequest.current) {
          setOptions(NO_OPTIONS);
          setSettledFor(provider);
          setError(describeProviderError(caught, { provider }).message);
        }
      } finally {
        if (request === latestRequest.current) setLoading(false);
      }
    },
    [adapters, provider]
  );

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const chooseProvider = useCallback(
    (next: SelectableProvider) => {
      // Re-choosing the current provider must not cancel its load: the
      // catalog effect only reruns when the provider changes.
      if (next === provider) return;
      ++latestRequest.current;
      setOptions(NO_OPTIONS);
      setSettledFor(null);
      setError(null);
      setLoading(true);
      setProviderState(next);
    },
    [provider]
  );

  const select = useCallback(
    async (modelId: string): Promise<boolean> => {
      if (!treeId || !provider) return false;
      // A typed id may be newer than the provider's list.
      const option = options.find((candidate) => candidate.id === modelId);
      setSaving(true);
      setError(null);
      try {
        const result = await useCases.updateTreeModelSettingsUseCase.execute({
          treeId,
          changes: {
            modelRef: parseModelRef(`${provider}:${modelId}`),
            modelName: option?.label ?? modelId,
            useMaxTokens: true,
            maxTokens: bufferModelTokenCap(treeModel.agent?.configuration),
          },
        });
        setTreeModel({ agent: result.agent, provider, id: modelId });
        markTreeModelChanged(treeId);
        return true;
      } catch (caught) {
        setError(toErrorMessage(caught));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [options, provider, treeId, treeModel.agent?.configuration, useCases]
  );

  const currentId = treeModel.provider === provider ? treeModel.id : null;
  const selectedName =
    treeModel.id !== null && settledFor === treeModel.provider
      ? (options.find((option) => option.id === treeModel.id)?.label ??
        treeModel.id)
      : null;

  return {
    providers,
    provider,
    chooseProvider,
    options: settledFor === provider ? options : NO_OPTIONS,
    currentId,
    selectedName,
    loaded,
    loading,
    saving,
    error,
    refresh: useCallback(() => loadCatalog(true), [loadCatalog]),
    select,
  };
};
