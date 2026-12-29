import { KEYED_PROVIDERS, type SelectableProvider } from '@domain/entities';
import type { AppServices } from '@interface/composition';
import { connectedBufferModelProviders } from './buffer-model-providers';

export type BufferConnections = {
  readonly providers: readonly SelectableProvider[];
  readonly lmStudioEndpoint: string;
};

/** Reads which providers have what a request needs: a key, or an address. */
export const loadBufferConnections = async (services: {
  readonly adapters: Pick<AppServices['adapters'], 'credentialStore'>;
  readonly repositories: Pick<
    AppServices['repositories'],
    'userPreferencesRepo'
  >;
}): Promise<BufferConnections> => {
  const [preferences, keys] = await Promise.all([
    services.repositories.userPreferencesRepo.get(),
    Promise.all(
      KEYED_PROVIDERS.map(async (provider) => {
        const key =
          await services.adapters.credentialStore.getProviderApiKey(provider);
        return [provider, Boolean(key?.trim())] as const;
      })
    ),
  ]);
  const lmStudioEndpoint = preferences.lmstudioSettings.endpoint;
  return {
    providers: connectedBufferModelProviders({
      keyed: Object.fromEntries(keys),
      lmStudioEndpoint,
    }),
    lmStudioEndpoint,
  };
};
