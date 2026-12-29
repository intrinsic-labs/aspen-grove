import {
  isTextCompletionRequest,
  LlmProviderError,
  type CompletionRequest,
  type CompletionResponse,
  type ILlmProvider,
  type ProviderRequest,
  type ReasoningSetting,
  type StreamChunk,
  type StreamInterruptionReason,
  type TextCompletionRequest,
} from '@application/services/llm';
import { linkAbortSignals } from '@application/services/dialogue-continuation/link-abort-signals';
import type { Provider } from '@domain/entities';
import {
  nextAttempt,
  NothingAddedError,
  type BaseModeAttempt,
} from './base-mode-attempts';
import { baseModeMessages } from './base-mode-messages';
import { createDocumentSeam } from './document-seam';
import { createLengthLimit } from './length-limit';
import { stripLeadingThinking } from './strip-leading-thinking';

export type BaseModeOptions = {
  /** The user's base mode prompt, or the default. */
  readonly prompt: string;
  /** The length the user chose, in tokens. The request allows more. */
  readonly maxTokens: number;
  readonly reasoning?: ReasoningSetting;
};

/** Reply text to document text: thinking out, joined, held to length. */
const createPipeline = (document: string, maxTokens: number) => {
  const thinking = stripLeadingThinking();
  const seam = createDocumentSeam(document);
  const limit = createLengthLimit(maxTokens);
  return {
    push: (text: string) => limit.push(seam.push(thinking.push(text))),
    end: () => limit.push(seam.push(thinking.end()) + seam.end()),
    limitReached: limit.reached,
  };
};

const assertHasText = (
  text: string,
  finishReason: CompletionResponse['finishReason'] | undefined,
  interruption: StreamInterruptionReason | undefined,
  provider: Provider
): void => {
  if (text.trim()) return;
  if (interruption) {
    const cancelled = interruption === 'cancelled';
    throw new LlmProviderError({
      code: cancelled
        ? 'cancelled'
        : interruption === 'timeout'
          ? 'timeout'
          : 'networkError',
      message: `The reply ended before any text (${interruption}).`,
      provider,
      retryable: !cancelled,
    });
  }
  throw new NothingAddedError(finishReason === 'stop');
};

/**
 * Lets a chat model stand in for a base model. It accepts the same literal
 * `TextCompletionRequest` a base model's adapter does and answers with only
 * the text that follows the document, so nothing above it knows which kind of
 * model wrote it. The raw response is passed on untouched, as evidence.
 */
export class BaseModeProvider implements ILlmProvider {
  readonly provider: Provider;

  constructor(
    private readonly inner: ILlmProvider,
    private readonly options: BaseModeOptions
  ) {
    this.provider = inner.provider;
  }

  initialize(...input: Parameters<ILlmProvider['initialize']>) {
    return this.inner.initialize(...input);
  }

  getCapabilities() {
    return this.inner.getCapabilities();
  }

  async generateCompletion(
    request: ProviderRequest
  ): Promise<CompletionResponse> {
    const literal = asLiteral(request);
    let attempt = this.firstAttempt();
    while (true) {
      try {
        return await this.complete(literal, attempt);
      } catch (error) {
        const next = literal.signal?.aborted
          ? null
          : nextAttempt(error, attempt);
        if (!next) throw error;
        attempt = next;
      }
    }
  }

  async *generateStreamingCompletion(
    request: ProviderRequest
  ): AsyncIterable<StreamChunk> {
    const literal = asLiteral(request);
    let attempt = this.firstAttempt();
    let answered = false;
    while (true) {
      try {
        for await (const chunk of this.stream(literal, attempt)) {
          answered = true;
          yield chunk;
        }
        return;
      } catch (error) {
        const next =
          answered || literal.signal?.aborted
            ? null
            : nextAttempt(error, attempt);
        if (!next) throw error;
        attempt = next;
      }
    }
  }

  private firstAttempt(): BaseModeAttempt {
    return { reasoning: this.options.reasoning, askForCue: true };
  }

  private async complete(
    request: TextCompletionRequest,
    attempt: BaseModeAttempt
  ): Promise<CompletionResponse> {
    const response = await this.inner.generateCompletion(
      this.toChat(request, attempt)
    );
    const text = createPipeline(request.prompt, this.options.maxTokens);
    const content = text.push(response.content) + text.end();
    assertHasText(
      content,
      response.finishReason,
      response.interruptionReason,
      this.provider
    );
    return {
      ...response,
      content,
      ...(text.limitReached() ? { finishReason: 'length' as const } : {}),
    };
  }

  private async *stream(
    request: TextCompletionRequest,
    attempt: BaseModeAttempt
  ): AsyncIterable<StreamChunk> {
    const enough = new AbortController();
    const linked = linkAbortSignals([request.signal, enough.signal]);
    const text = createPipeline(request.prompt, this.options.maxTokens);
    let content = '';
    let received = false;
    try {
      const chunks = this.inner.generateStreamingCompletion(
        this.toChat({ ...request, signal: linked.signal }, attempt)
      );
      for await (const chunk of chunks) {
        if (chunk.type === 'text' && chunk.content) {
          received = true;
          const shown = text.push(chunk.content);
          content += shown;
          if (shown) yield { ...chunk, content: shown };
          // Stop paying for text that won't be used, but keep reading: the
          // adapter's last chunk carries the raw response to store.
          if (text.limitReached()) enough.abort();
          continue;
        }
        if (chunk.type !== 'done') {
          yield chunk;
          continue;
        }
        const rest =
          (received ? '' : text.push(chunk.content ?? '')) + text.end();
        content += rest;
        const cut = text.limitReached();
        assertHasText(
          content,
          chunk.finishReason,
          cut ? undefined : chunk.interruptedReason,
          this.provider
        );
        if (rest) yield { type: 'text', content: rest };
        yield {
          ...chunk,
          content,
          ...(cut
            ? { finishReason: 'length' as const, interruptedReason: undefined }
            : {}),
        };
      }
    } finally {
      linked.dispose();
    }
  }

  private toChat(
    { kind: _kind, prompt, ...request }: TextCompletionRequest,
    attempt: BaseModeAttempt
  ): CompletionRequest {
    return {
      ...request,
      ...baseModeMessages(prompt, this.options.prompt, attempt.askForCue),
      ...(attempt.reasoning ? { reasoning: attempt.reasoning } : {}),
    };
  }
}

const asLiteral = (request: ProviderRequest): TextCompletionRequest => {
  if (isTextCompletionRequest(request)) return request;
  throw new Error('Base mode continues a document, not a conversation.');
};
