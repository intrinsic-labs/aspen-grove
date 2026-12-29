import {
  collectCompletion,
  LlmProviderError,
  type CompletionRequest,
  type ILlmProvider,
  type ProviderRequest,
  type StreamChunk,
  type StreamInterruptionReason,
} from '@application/services/llm';
import type { ContentHash } from '@domain/value-objects';
import { BaseModeProvider, type BaseModeOptions } from './base-mode-provider';

const rawResponse = {
  rawBytes: 'raw',
  rawBytesHash: 'hash' as ContentHash,
  requestTimestamp: new Date(0),
  responseTimestamp: new Date(1),
  latencyMs: 1,
  responseBody: 'raw',
  responseHeaders: '',
};

/** Streams `pieces` the way the real adapters do, abort included. */
const chatModel = (
  pieces: readonly string[],
  behaviour: {
    readonly drop?: StreamInterruptionReason;
    readonly refuseReasoning?: boolean;
    readonly onPiece?: (index: number) => void;
  } = {}
) => {
  const requests: CompletionRequest[] = [];
  const inner: ILlmProvider = {
    provider: 'openrouter',
    initialize: async () => true,
    getCapabilities: () => ({
      supportsStreaming: true,
      supportsSystemPrompt: true,
      supportedModels: [],
    }),
    generateCompletion: async (request) => {
      requests.push(request as CompletionRequest);
      return { content: pieces.join(''), finishReason: 'stop', rawResponse };
    },
    async *generateStreamingCompletion(
      request: ProviderRequest
    ): AsyncIterable<StreamChunk> {
      const chat = request as CompletionRequest;
      requests.push(chat);
      if (behaviour.refuseReasoning && chat.reasoning) {
        throw new LlmProviderError({
          code: 'invalidRequest',
          message: 'no such setting',
          provider: 'openrouter',
          retryable: false,
        });
      }
      let content = '';
      for (const [index, piece] of pieces.entries()) {
        if (chat.signal?.aborted) break;
        content += piece;
        yield { type: 'text', content: piece };
        behaviour.onPiece?.(index);
      }
      const reason = chat.signal?.aborted ? 'cancelled' : behaviour.drop;
      yield {
        type: 'done',
        content,
        finishReason: reason ? 'error' : 'stop',
        interruptedReason: reason,
        rawResponse,
      };
    },
  };
  return { inner, requests };
};

const draw = (
  inner: ILlmProvider,
  input: {
    readonly document?: string;
    readonly options?: Partial<BaseModeOptions>;
    readonly signal?: AbortSignal;
    readonly stream?: boolean;
  } = {}
) => {
  const deltas: string[] = [];
  const completion = collectCompletion({
    llmProvider: new BaseModeProvider(inner, {
      prompt: 'BASE MODE',
      maxTokens: 50,
      ...input.options,
    }),
    request: {
      kind: 'text',
      prompt: input.document ?? 'The snow fell',
      model: 'some/chat-model',
      maxTokens: 2098,
      signal: input.signal,
    },
    stream: input.stream ?? true,
    retry: { maxRetries: 0 },
    onTextDelta: ({ delta }) => void deltas.push(delta),
  });
  return completion.then((result) => ({ result, deltas }));
};

it('sends the document as it stands, under the prompt and join note', async () => {
  const { inner, requests } = chatModel(['fell', ' softly']);
  const { result } = await draw(inner, {
    options: { reasoning: { effort: 'low' } },
  });

  expect(result.content).toBe(' softly');
  expect(requests[0]).toMatchObject({
    messages: [{ role: 'user', content: 'The snow fell' }],
    maxTokens: 2098,
    reasoning: { effort: 'low' },
  });
  expect(requests[0]?.systemPrompt).toMatch(/^BASE MODE\n\n.*: fell\n/);
  expect(requests[0]).not.toHaveProperty('prompt');
});

it('describes a blank page, since chat APIs refuse an empty message', async () => {
  const { inner, requests } = chatModel(['Once']);
  expect((await draw(inner, { document: '' })).result.content).toBe('Once');
  expect(requests[0]?.messages[0]?.content).toBe('[The document is blank.]');
});

it('shows exactly the text it saves', async () => {
  const { inner } = chatModel(['fe', 'll', ' so', 'ftly']);
  const { result, deltas } = await draw(inner);
  expect(deltas.join('')).toBe(' softly');
  expect(result.content).toBe(' softly');
});

it('ends at the chosen length as a finished draw, not a stopped one', async () => {
  const { inner } = chatModel(['fell', ...Array(200).fill(' word')]);
  const { result, deltas } = await draw(inner, { options: { maxTokens: 5 } });
  expect(result.content).toBe(' word word word word');
  expect(deltas.join('')).toBe(result.content);
  expect(result.finishReason).toBe('length');
  expect(result.interruptionReason).toBeUndefined();
  expect(result.rawResponse).toBe(rawResponse);
});

it('keeps a real Stop a stop', async () => {
  const stop = new AbortController();
  const { inner } = chatModel(['fell', ' softly', ' down'], {
    onPiece: (index) => index === 1 && stop.abort(),
  });
  const { result } = await draw(inner, { signal: stop.signal });
  expect(result.content).toBe(' softly');
  expect(result.interruptionReason).toBe('cancelled');
});

it('leaves no marker in the document when the stream drops', async () => {
  const { inner } = chatModel(['fell', ' softly'], { drop: 'network' });
  const { result } = await draw(inner);
  expect(result.content).toBe(' softly');
  expect(result.interruptionReason).toBe('network');
});

it('asks again without the thinking setting when it is refused', async () => {
  const { inner, requests } = chatModel(['fell softly'], {
    refuseReasoning: true,
  });
  const { result } = await draw(inner, {
    options: { reasoning: { effort: 'low' } },
  });
  expect(result.content).toBe(' softly');
  expect(requests.map((request) => request.reasoning)).toEqual([
    { effort: 'low' },
    undefined,
  ]);
});

it('tries low thinking when none is refused', async () => {
  const { inner, requests } = chatModel(['fell softly'], {
    refuseReasoning: true,
  });
  await draw(inner, { options: { reasoning: { effort: 'none' } } });
  expect(requests.map((request) => request.reasoning)).toEqual([
    { effort: 'none' },
    { effort: 'low' },
    undefined,
  ]);
});

it('asks once more, plainly, when the model only repeats the last word', async () => {
  const { inner, requests } = chatModel(['fell']);
  await expect(draw(inner)).rejects.toThrow(
    'The model returned no text to add.'
  );
  expect(requests.map((request) => request.systemPrompt)).toEqual([
    expect.stringContaining(': fell'),
    'BASE MODE',
  ]);
});

it('says so when thinking used the whole reply', async () => {
  await expect(draw(chatModel([]).inner)).rejects.toThrow(
    'The model returned no text to add.'
  );
  await expect(
    draw(chatModel([], { drop: 'network' }).inner)
  ).rejects.toMatchObject({ code: 'networkError', retryable: true });
});

it('joins and limits a reply that was not streamed', async () => {
  const { inner } = chatModel(['fell one two three four']);
  const { result } = await draw(inner, {
    stream: false,
    options: { maxTokens: 2 },
  });
  expect(result).toMatchObject({ content: ' one two', finishReason: 'length' });
});
