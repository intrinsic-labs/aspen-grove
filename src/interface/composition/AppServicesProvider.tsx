import { OpenBufferDocumentUseCase } from '@application/use-cases/OpenBufferDocumentUseCase';
import { StoreBufferDraftUseCase } from '@application/use-cases/StoreBufferDraftUseCase';
import { SwitchBufferPathUseCase } from '@application/use-cases/SwitchBufferPathUseCase';
import {
  BufferCommands,
  CommitBufferChangesUseCase,
} from '@application/use-cases/CommitBufferChangesUseCase';
import { WatermelonBufferDraftStore } from '@infrastructure/persistence/watermelon/repositories/WatermelonBufferDraftStore';
import { WatermelonBufferMutationRepository } from '@infrastructure/persistence/watermelon/repositories/WatermelonBufferMutationRepository';
import { AnthropicAdapter, OpenAIAdapter } from '@infrastructure/llm';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  CreateBufferLoomTreeUseCase,
  CreateDialogueLoomTreeUseCase,
  CreateSharedAgentUseCase,
  DeleteAgentUseCase,
  EditDialogueNodeUseCase,
  ExportLoomTreeUseCase,
  ExportPathMarkdownUseCase,
  GenerateDialogueContinuationUseCase,
  GenerateBufferContinuationsUseCase,
  GenerateParallelContinuationsUseCase,
  GenerateTreeTitleUseCase,
  TitleTreeFromFirstMessageUseCase,
  GetSetupStatusUseCase,
  ImportLoomTreeUseCase,
  SendDialogueTurnUseCase,
  SwitchDialoguePathUseCase,
  UpdateAgentConfigurationUseCase,
  UpdateTreeModelSettingsUseCase,
} from '@application/use-cases';
import {
  CatalogModelOutputLimits,
  LMStudioAdapter,
  OpenRouterAdapter,
  OpenRouterModelCatalog,
  ProviderRegistry,
} from '@infrastructure/llm';
import { ReadAloudService } from '@application/services/speech';
import { ActiveBufferDraws } from '@application/services/buffer/active-buffer-draws';
import { runStartupOrchestrator } from '@infrastructure/bootstrap';
import database from '@infrastructure/persistence/watermelon/index.native';
import { subscribeToDatabaseSetupError } from '@infrastructure/persistence/watermelon/setup-error';
import {
  WatermelonAgentRepository,
  WatermelonContinuationCountPreferenceRepository,
  WatermelonEdgeRepository,
  WatermelonGroveRepository,
  WatermelonLoomTreeRepository,
  WatermelonNodeRepository,
  WatermelonPathRepository,
  WatermelonPathStateRepository,
  WatermelonRawApiResponseRepository,
  WatermelonTagRepository,
  WatermelonUserPreferencesRepository,
  WatermelonVoicePreferencesRepository,
} from '@infrastructure/persistence/watermelon/repositories';
import { ExpoSecureCredentialStore } from '@infrastructure/security';
import { ExpoSpeechSynthesizer } from '@infrastructure/speech';
import { parseULID, type ULID } from '@domain/value-objects';
import {
  findProviderApiKey,
  getProviderApiKey,
} from '@/interface/components/chat/provider-key';
import { directProviderEndpoint } from './direct-provider-endpoints';
import { useAspenGroveTheme } from '@/interface/hooks/useAspenGroveTheme';
import { AppText } from '@/interface/ui/value-objects';

export type AppServices = {
  readonly repositories: {
    readonly bufferMutationRepo: WatermelonBufferMutationRepository;
    readonly bufferDraftStore: WatermelonBufferDraftStore;
    readonly agentRepo: WatermelonAgentRepository;
    readonly continuationCountRepo: WatermelonContinuationCountPreferenceRepository;
    readonly edgeRepo: WatermelonEdgeRepository;
    readonly groveRepo: WatermelonGroveRepository;
    readonly treeRepo: WatermelonLoomTreeRepository;
    readonly nodeRepo: WatermelonNodeRepository;
    readonly pathRepo: WatermelonPathRepository;
    readonly pathStateRepo: WatermelonPathStateRepository;
    readonly rawApiResponseRepo: WatermelonRawApiResponseRepository;
    readonly tagRepo: WatermelonTagRepository;
    readonly userPreferencesRepo: WatermelonUserPreferencesRepository;
    readonly voicePreferencesRepo: WatermelonVoicePreferencesRepository;
  };
  readonly adapters: {
    readonly providerRegistry: ProviderRegistry;
    readonly credentialStore: ExpoSecureCredentialStore;
    readonly openRouterCatalog: OpenRouterModelCatalog;
  };
  readonly speech: {
    readonly readAloud: ReadAloudService;
  };
  readonly useCases: {
    readonly commitBufferChangesUseCase: CommitBufferChangesUseCase;
    readonly switchBufferPathUseCase: SwitchBufferPathUseCase;
    readonly openBufferDocumentUseCase: OpenBufferDocumentUseCase;
    readonly storeBufferDraftUseCase: StoreBufferDraftUseCase;
    readonly createBufferLoomTreeUseCase: CreateBufferLoomTreeUseCase;
    readonly createDialogueLoomTreeUseCase: CreateDialogueLoomTreeUseCase;
    readonly createSharedAgentUseCase: CreateSharedAgentUseCase;
    readonly deleteAgentUseCase: DeleteAgentUseCase;
    readonly editDialogueNodeUseCase: EditDialogueNodeUseCase;
    readonly exportLoomTreeUseCase: ExportLoomTreeUseCase;
    readonly exportPathMarkdownUseCase: ExportPathMarkdownUseCase;
    readonly generateDialogueContinuationUseCase: GenerateDialogueContinuationUseCase;
    readonly generateBufferContinuationsUseCase: GenerateBufferContinuationsUseCase;
    readonly generateParallelContinuationsUseCase: GenerateParallelContinuationsUseCase;
    readonly generateTreeTitleUseCase: GenerateTreeTitleUseCase;
    readonly titleTreeFromFirstMessageUseCase: TitleTreeFromFirstMessageUseCase;
    readonly getSetupStatusUseCase: GetSetupStatusUseCase;
    readonly importLoomTreeUseCase: ImportLoomTreeUseCase;
    readonly sendDialogueTurnUseCase: SendDialogueTurnUseCase;
    readonly switchDialoguePathUseCase: SwitchDialoguePathUseCase;
    readonly updateAgentConfigurationUseCase: UpdateAgentConfigurationUseCase;
    readonly updateTreeModelSettingsUseCase: UpdateTreeModelSettingsUseCase;
  };
};

export type AppBootstrapResult = {
  readonly userPreferencesId: ULID;
  readonly ownerAgentId: ULID;
  readonly groveId: ULID;
  readonly createdSmokeTreeId?: ULID;
  readonly existingTreeCount?: number;
};

type AppBootstrapState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | { readonly status: 'ready'; readonly result: AppBootstrapResult };

type AppCompositionContextValue = {
  readonly services: AppServices;
  readonly bootstrap: AppBootstrapState;
};

const AppCompositionContext = createContext<AppCompositionContextValue | null>(
  null
);

const buildAppServices = (): AppServices => {
  const userPreferencesRepo = new WatermelonUserPreferencesRepository(database);
  const repositories = {
    bufferMutationRepo: new WatermelonBufferMutationRepository(database),
    bufferDraftStore: new WatermelonBufferDraftStore(database),
    agentRepo: new WatermelonAgentRepository(database),
    continuationCountRepo: new WatermelonContinuationCountPreferenceRepository(
      database
    ),
    edgeRepo: new WatermelonEdgeRepository(database),
    groveRepo: new WatermelonGroveRepository(database),
    treeRepo: new WatermelonLoomTreeRepository(database),
    nodeRepo: new WatermelonNodeRepository(database),
    pathRepo: new WatermelonPathRepository(database),
    pathStateRepo: new WatermelonPathStateRepository(database),
    rawApiResponseRepo: new WatermelonRawApiResponseRepository(database),
    tagRepo: new WatermelonTagRepository(database),
    userPreferencesRepo,
    voicePreferencesRepo: new WatermelonVoicePreferencesRepository(
      database,
      userPreferencesRepo
    ),
  } as const;

  const openRouterAdapter = new OpenRouterAdapter();
  const lmStudioAdapter = new LMStudioAdapter();

  const openRouterCatalog = new OpenRouterModelCatalog(database);
  const adapters = {
    providerRegistry: new ProviderRegistry({
      openrouter: openRouterAdapter,
      lmstudio: lmStudioAdapter,
      anthropic: new AnthropicAdapter(
        undefined,
        undefined,
        directProviderEndpoint('anthropic')
      ),
      openai: new OpenAIAdapter(
        undefined,
        undefined,
        directProviderEndpoint('openai')
      ),
    }),
    credentialStore: new ExpoSecureCredentialStore(),
    openRouterCatalog,
  } as const;
  const modelOutputLimits = new CatalogModelOutputLimits(openRouterCatalog, {
    anthropic: adapters.providerRegistry.getAnthropicAdapter(),
    openai: adapters.providerRegistry.getOpenAIAdapter(),
  });

  const bufferCommands = new BufferCommands(repositories);
  const activeBufferDraws = new ActiveBufferDraws();
  const useCases = {
    commitBufferChangesUseCase: new CommitBufferChangesUseCase(bufferCommands),
    switchBufferPathUseCase: new SwitchBufferPathUseCase(bufferCommands),
    openBufferDocumentUseCase: new OpenBufferDocumentUseCase({
      activeBufferDraws,
      treeRepo: repositories.treeRepo,
      groveRepo: repositories.groveRepo,
      nodeRepo: repositories.nodeRepo,
      edgeRepo: repositories.edgeRepo,
      pathRepo: repositories.pathRepo,
      bufferDraftStore: repositories.bufferDraftStore,
      bufferMutationRepo: repositories.bufferMutationRepo,
      rawApiResponseRepo: repositories.rawApiResponseRepo,
    }),
    storeBufferDraftUseCase: new StoreBufferDraftUseCase(
      repositories.bufferDraftStore
    ),
    createBufferLoomTreeUseCase: new CreateBufferLoomTreeUseCase({
      groveRepository: repositories.groveRepo,
      agentRepository: repositories.agentRepo,
      loomTreeRepository: repositories.treeRepo,
      nodeRepository: repositories.nodeRepo,
      pathRepository: repositories.pathRepo,
      pathStateRepository: repositories.pathStateRepo,
    }),
    createDialogueLoomTreeUseCase: new CreateDialogueLoomTreeUseCase({
      groveRepository: repositories.groveRepo,
      agentRepository: repositories.agentRepo,
      loomTreeRepository: repositories.treeRepo,
      nodeRepository: repositories.nodeRepo,
      pathRepository: repositories.pathRepo,
      pathStateRepository: repositories.pathStateRepo,
    }),
    editDialogueNodeUseCase: new EditDialogueNodeUseCase({
      nodeRepository: repositories.nodeRepo,
      edgeRepository: repositories.edgeRepo,
      pathRepository: repositories.pathRepo,
      pathStateRepository: repositories.pathStateRepo,
    }),
    sendDialogueTurnUseCase: new SendDialogueTurnUseCase({
      agentRepository: repositories.agentRepo,
      loomTreeRepository: repositories.treeRepo,
      nodeRepository: repositories.nodeRepo,
      edgeRepository: repositories.edgeRepo,
      pathRepository: repositories.pathRepo,
      pathStateRepository: repositories.pathStateRepo,
      rawApiResponseRepository: repositories.rawApiResponseRepo,
      providerRegistry: adapters.providerRegistry,
      modelOutputLimits,
    }),
    generateDialogueContinuationUseCase:
      new GenerateDialogueContinuationUseCase({
        agentRepository: repositories.agentRepo,
        loomTreeRepository: repositories.treeRepo,
        nodeRepository: repositories.nodeRepo,
        edgeRepository: repositories.edgeRepo,
        pathRepository: repositories.pathRepo,
        pathStateRepository: repositories.pathStateRepo,
        rawApiResponseRepository: repositories.rawApiResponseRepo,
        providerRegistry: adapters.providerRegistry,
        modelOutputLimits,
      }),
    generateParallelContinuationsUseCase:
      new GenerateParallelContinuationsUseCase({
        agentRepository: repositories.agentRepo,
        loomTreeRepository: repositories.treeRepo,
        nodeRepository: repositories.nodeRepo,
        edgeRepository: repositories.edgeRepo,
        pathRepository: repositories.pathRepo,
        rawApiResponseRepository: repositories.rawApiResponseRepo,
        providerRegistry: adapters.providerRegistry,
        modelOutputLimits,
      }),
    generateBufferContinuationsUseCase: new GenerateBufferContinuationsUseCase({
      activeBufferDraws,
      commitBufferChangesUseCase: new CommitBufferChangesUseCase(
        bufferCommands
      ),
      bufferMutationRepository: repositories.bufferMutationRepo,
      treeRepository: repositories.treeRepo,
      agentRepository: repositories.agentRepo,
      nodeRepository: repositories.nodeRepo,
      edgeRepository: repositories.edgeRepo,
      pathRepository: repositories.pathRepo,
      rawApiResponseRepository: repositories.rawApiResponseRepo,
      providerRegistry: adapters.providerRegistry,
      modelOutputLimits,
      findCatalogModel: async (provider, modelIdentifier) => {
        if (provider === 'openrouter') {
          // A model can answer while the public catalog can't be read.
          const models = await adapters.openRouterCatalog
            .getModels()
            .catch(() => []);
          return models.find((model) => model.id === modelIdentifier) ?? null;
        }
        if (provider === 'lmstudio') {
          return (
            (
              await adapters.providerRegistry.getLMStudioAdapter().fetchModels()
            ).find((model) => model.id === modelIdentifier) ?? null
          );
        }
        return null;
      },
      resolveProviderConnection: async (provider) => ({
        apiKey: await getProviderApiKey(adapters.credentialStore, provider),
        ...(provider === 'lmstudio'
          ? {
              endpoint: (await repositories.userPreferencesRepo.get())
                .lmstudioSettings.endpoint,
            }
          : {}),
      }),
    }),
    switchDialoguePathUseCase: new SwitchDialoguePathUseCase({
      pathRepository: repositories.pathRepo,
      pathStateRepository: repositories.pathStateRepo,
      nodeRepository: repositories.nodeRepo,
      edgeRepository: repositories.edgeRepo,
    }),
    // Agents: Settings → Agents, and a tree's Model Settings
    createSharedAgentUseCase: new CreateSharedAgentUseCase({
      agentRepository: repositories.agentRepo,
    }),
    updateAgentConfigurationUseCase: new UpdateAgentConfigurationUseCase({
      agentRepository: repositories.agentRepo,
    }),
    updateTreeModelSettingsUseCase: new UpdateTreeModelSettingsUseCase({
      agentRepository: repositories.agentRepo,
      loomTreeRepository: repositories.treeRepo,
    }),
    deleteAgentUseCase: new DeleteAgentUseCase({
      agentRepository: repositories.agentRepo,
      loomTreeRepository: repositories.treeRepo,
    }),
    // Import/export (Open Loom — docs/open-loom/spec.md)
    exportLoomTreeUseCase: new ExportLoomTreeUseCase({
      loomTreeRepository: repositories.treeRepo,
      nodeRepository: repositories.nodeRepo,
      edgeRepository: repositories.edgeRepo,
      agentRepository: repositories.agentRepo,
      rawApiResponseRepository: repositories.rawApiResponseRepo,
    }),
    exportPathMarkdownUseCase: new ExportPathMarkdownUseCase({
      loomTreeRepository: repositories.treeRepo,
      nodeRepository: repositories.nodeRepo,
      pathRepository: repositories.pathRepo,
      agentRepository: repositories.agentRepo,
    }),
    importLoomTreeUseCase: new ImportLoomTreeUseCase({
      loomTreeRepository: repositories.treeRepo,
      nodeRepository: repositories.nodeRepo,
      edgeRepository: repositories.edgeRepo,
      agentRepository: repositories.agentRepo,
      pathRepository: repositories.pathRepo,
      pathStateRepository: repositories.pathStateRepo,
      userPreferencesRepository: repositories.userPreferencesRepo,
    }),
    generateTreeTitleUseCase: new GenerateTreeTitleUseCase({
      loomTreeRepository: repositories.treeRepo,
      agentRepository: repositories.agentRepo,
      userPreferencesRepository: repositories.userPreferencesRepo,
      providerRegistry: adapters.providerRegistry,
    }),
    titleTreeFromFirstMessageUseCase: new TitleTreeFromFirstMessageUseCase({
      loomTreeRepository: repositories.treeRepo,
    }),
    // First-run onboarding and the Home / Loom Trees empty states.
    getSetupStatusUseCase: new GetSetupStatusUseCase({
      agentRepository: repositories.agentRepo,
      userPreferencesRepository: repositories.userPreferencesRepo,
      hasProviderKey: async (provider) =>
        (await findProviderApiKey(adapters.credentialStore, provider)) !== null,
    }),
  } as const;

  const speech = {
    readAloud: new ReadAloudService(new ExpoSpeechSynthesizer()),
  } as const;

  return {
    repositories,
    adapters,
    useCases,
    speech,
  };
};

const toBootstrapResult = (
  result: Awaited<ReturnType<typeof runStartupOrchestrator>>
): AppBootstrapResult => ({
  userPreferencesId: parseULID(result.userPreferencesId),
  ownerAgentId: parseULID(result.ownerAgentId),
  groveId: parseULID(result.groveId),
  createdSmokeTreeId: result.createdSmokeTreeId
    ? parseULID(result.createdSmokeTreeId)
    : undefined,
  existingTreeCount: result.existingTreeCount,
});

type AppServicesProviderProps = {
  readonly children: ReactNode;
};

export const AppServicesProvider = ({ children }: AppServicesProviderProps) => {
  const services = useMemo(() => buildAppServices(), []);
  const [bootstrap, setBootstrap] = useState<AppBootstrapState>({
    status: 'loading',
  });

  useEffect(() => {
    let isCancelled = false;

    // A corrupted/unopenable database would otherwise fail silently inside
    // the SQLite adapter; surface it through the bootstrap gate instead.
    // Replays an already-recorded error on subscribe.
    const unsubscribeSetupError = subscribeToDatabaseSetupError((error) => {
      if (!isCancelled) {
        setBootstrap({
          status: 'error',
          message: `Database failed to load: ${error.message}`,
        });
      }
    });

    const runBootstrap = async () => {
      try {
        const startupResult = await runStartupOrchestrator(database, {
          ensureDialogueSmokeTreeIfEmpty: false,
        });
        if (isCancelled) {
          return;
        }

        const userPreferences =
          await services.repositories.userPreferencesRepo.get();

        // Initialize LM Studio adapter with stored connection settings.
        // This is connection-level config (endpoint, auto-load) — NOT a
        // declaration that LM Studio is the active provider.
        const lmSettings = userPreferences.lmstudioSettings;
        if (lmSettings) {
          const lmAdapter =
            services.adapters.providerRegistry.getLMStudioAdapter();
          await lmAdapter.initialize(
            { apiKey: '' }, // Token retrieved from secure store at request time
            { endpoint: lmSettings.endpoint }
          );
          lmAdapter.configure({
            autoLoadModels: lmSettings.autoLoadModels,
          });
        }

        setBootstrap({
          status: 'ready',
          result: toBootstrapResult(startupResult),
        });
      } catch (error) {
        if (isCancelled) {
          return;
        }
        setBootstrap({
          status: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      }
    };

    void runBootstrap();

    return () => {
      isCancelled = true;
      unsubscribeSetupError();
    };
  }, [services]);

  const value = useMemo(
    () => ({
      services,
      bootstrap,
    }),
    [bootstrap, services]
  );

  return (
    <AppCompositionContext.Provider value={value}>
      {children}
    </AppCompositionContext.Provider>
  );
};

export const useAppServices = (): AppServices => {
  const context = useContext(AppCompositionContext);
  if (!context) {
    throw new Error('useAppServices must be used within AppServicesProvider');
  }
  return context.services;
};

export const useAppBootstrapState = (): AppBootstrapState => {
  const context = useContext(AppCompositionContext);
  if (!context) {
    throw new Error(
      'useAppBootstrapState must be used within AppServicesProvider'
    );
  }
  return context.bootstrap;
};

type AppBootstrapGateProps = {
  readonly children: ReactNode;
};

export const AppBootstrapGate = ({ children }: AppBootstrapGateProps) => {
  const { colors } = useAspenGroveTheme();
  const bootstrap = useAppBootstrapState();

  if (bootstrap.status === 'loading') {
    return (
      <View testID="app-bootstrap-loading" style={styles.centerWrap}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (bootstrap.status === 'error') {
    return (
      <View testID="app-bootstrap-error" style={styles.centerWrap}>
        <AppText variant="meta" tone="accent">
          {bootstrap.message}
        </AppText>
      </View>
    );
  }

  return <>{children}</>;
};

const styles = StyleSheet.create({
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
});
