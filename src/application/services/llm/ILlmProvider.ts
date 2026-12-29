import type { Provider } from '@domain/entities';
import type { ContentHash } from '@domain/value-objects';

export type ProviderCapabilities = {
  readonly supportsStreaming: boolean;
  readonly supportsSystemPrompt: boolean;
  readonly supportedModels: readonly string[];
};

export type MessageRole = 'user' | 'assistant' | 'system';

export type TextBlock = {
  readonly type: 'text';
  readonly text: string;
};

export type ImageSource = {
  readonly type: 'base64' | 'url';
  readonly mediaType: string;
  readonly data: string;
};

export type ImageBlock = {
  readonly type: 'image';
  readonly source: ImageSource;
};

export type MessageContent = string | readonly (TextBlock | ImageBlock)[];

export type Message = {
  readonly role: MessageRole;
  readonly content: MessageContent;
};

export type TokenUsage = {
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly totalTokens: number;
};

/**
 * How much a reasoning model may think: a level its provider names, or `off`.
 */
export type ReasoningSetting = 'off' | { readonly effort: string };

export type CompletionRequest = {
  readonly messages: readonly Message[];
  readonly model: string;
  readonly systemPrompt?: string;
  readonly temperature?: number;
  readonly maxTokens?: number;
  readonly stopSequences?: readonly string[];
  /** Absent leaves the provider's default. LM Studio has no such setting. */
  readonly reasoning?: ReasoningSetting;
  /**
   * Cancels this one request. Adapters abort the underlying fetch; a stream
   * that already produced text ends with a `done` chunk whose
   * `interruptedReason` is `cancelled`, otherwise they throw an
   * `LlmProviderError` with code `cancelled`.
   */
  readonly signal?: AbortSignal;
};

/**
 * A base-model request: one literal prompt, continued verbatim, with no chat
 * roles, system prompt or template. Sent to an OpenAI-compatible
 * `/v1/completions` route, and answered as raw text (`choices[].text`).
 */
export type TextCompletionRequest = Omit<
  CompletionRequest,
  'messages' | 'systemPrompt'
> & {
  readonly kind: 'text';
  readonly prompt: string;
};

/** What a provider adapter accepts: a chat request or a literal-prompt one. */
export type ProviderRequest = CompletionRequest | TextCompletionRequest;

/** Narrows a request to the literal-prompt shape. */
export const isTextCompletionRequest = (
  request: ProviderRequest
): request is TextCompletionRequest => 'prompt' in request;

export type RawResponseCapture = {
  readonly rawBytes: string;
  readonly rawBytesHash: ContentHash;
  readonly requestTimestamp: Date;
  readonly responseTimestamp: Date;
  readonly latencyMs: number;
  readonly requestId?: string;
  readonly modelIdentifier?: string;
  readonly responseBody: string;
  readonly responseHeaders: string;
};

export type CompletionResponse = {
  readonly content: string;
  readonly finishReason: 'stop' | 'length' | 'toolUse' | 'error';
  readonly interruptionReason?: StreamInterruptionReason;
  readonly usage?: TokenUsage;
  readonly rawResponse: RawResponseCapture;
};

export type StreamInterruptionReason =
  'timeout' | 'network' | 'provider_error' | 'cancelled';

export type StreamChunk = {
  readonly type: 'text' | 'done' | 'error';
  readonly content?: string;
  readonly usage?: TokenUsage;
  readonly finishReason?: CompletionResponse['finishReason'];
  readonly interruptedReason?: StreamInterruptionReason;
  readonly rawResponse?: RawResponseCapture;
  readonly error?: string;
};

export type LlmProviderCredentials = {
  readonly apiKey: string;
};

export type LlmProviderInitializeOptions = {
  readonly endpoint?: string;
  readonly appName?: string;
  readonly appUrl?: string;
  /** Anthropic keys not scoped to a workspace require an explicit workspace ID. */
  readonly workspaceId?: string;
};

export type LlmProviderErrorCode =
  | 'authenticationFailed'
  | 'rateLimited'
  | 'contextTooLong'
  | 'modelNotFound'
  | 'invalidRequest'
  | 'serverError'
  | 'networkError'
  | 'timeout'
  | 'contentFiltered'
  | 'cancelled'
  | 'unknown';

export class LlmProviderError extends Error {
  readonly code: LlmProviderErrorCode;
  readonly provider: Provider;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;

  constructor(input: {
    readonly code: LlmProviderErrorCode;
    readonly message: string;
    readonly provider: Provider;
    readonly retryable: boolean;
    readonly retryAfterMs?: number;
  }) {
    super(input.message);
    this.name = 'LlmProviderError';
    this.code = input.code;
    this.provider = input.provider;
    this.retryable = input.retryable;
    this.retryAfterMs = input.retryAfterMs;
  }
}

/**
 * App-layer contract for provider adapters.
 */
export interface ILlmProvider {
  readonly provider: Provider;
  initialize(
    credentials: LlmProviderCredentials,
    options?: LlmProviderInitializeOptions
  ): Promise<boolean>;
  getCapabilities(): ProviderCapabilities;
  generateCompletion(request: ProviderRequest): Promise<CompletionResponse>;
  generateStreamingCompletion(
    request: ProviderRequest
  ): AsyncIterable<StreamChunk>;
}
