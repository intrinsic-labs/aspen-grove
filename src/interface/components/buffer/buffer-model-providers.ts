import {
  isSelectableProvider,
  SELECTABLE_PROVIDERS,
  type SelectableProvider,
} from '@domain/entities';

export type BufferConnectionSnapshot = {
  /** Hosted providers with a stored key. */
  readonly keyed: Partial<Record<SelectableProvider, boolean>>;
  readonly lmStudioEndpoint: string;
};

/** The providers a buffer can use now, in Settings' order. */
export const connectedBufferModelProviders = (
  connections: BufferConnectionSnapshot
): readonly SelectableProvider[] =>
  SELECTABLE_PROVIDERS.filter((provider) =>
    provider === 'lmstudio'
      ? Boolean(connections.lmStudioEndpoint.trim())
      : connections.keyed[provider] === true
  );

export const bufferProviderFromModelRef = (
  modelRef: string | undefined
): SelectableProvider | null => {
  const colon = modelRef?.indexOf(':') ?? -1;
  const provider = colon > 0 ? modelRef?.slice(0, colon) : undefined;
  return provider && isSelectableProvider(provider) ? provider : null;
};

export const bufferModelIdFromRef = (
  modelRef: string | undefined
): string | null => {
  const colon = modelRef?.indexOf(':') ?? -1;
  return colon > 0 ? (modelRef?.slice(colon + 1) ?? null) : null;
};

/** Prefer the tree's current provider, then the first connected one. */
export const initialBufferModelProvider = (
  current: SelectableProvider | null,
  connected: readonly SelectableProvider[]
): SelectableProvider | null =>
  current && connected.includes(current) ? current : (connected[0] ?? null);
