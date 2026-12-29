import type { AgentConfiguration } from '@domain/entities';

/** The spec's short default keeps an unconfigured first draw deliberate. */
export const DEFAULT_BUFFER_MAX_TOKENS = 50;

export const bufferModelTokenCap = (
  configuration: AgentConfiguration | null | undefined
): number => configuration?.maxTokens ?? DEFAULT_BUFFER_MAX_TOKENS;
