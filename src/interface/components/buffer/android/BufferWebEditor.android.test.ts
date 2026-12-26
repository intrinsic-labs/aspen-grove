import { createElement } from 'react';
import { act } from '@interface/test-support/render-hook';
import { BufferWebEditor } from './BufferWebEditor.android';
import type { BufferWebEditorProps } from './buffer-web-editor-props';

const mockSent: { type: string; text?: string }[] = [];
let mockReceive: (event: { nativeEvent: { data: string } }) => void;

jest.mock('react-native-webview', () => {
  const React = require('react');
  return {
    WebView: React.forwardRef((props: never, ref: never) => {
      mockReceive = (props as { onMessage: typeof mockReceive }).onMessage;
      React.useImperativeHandle(ref, () => ({
        postMessage: (raw: string) => mockSent.push(JSON.parse(raw)),
      }));
      return null;
    }),
  };
});

const props = (
  overrides: Partial<BufferWebEditorProps> = {}
): BufferWebEditorProps => ({
  epoch: 1,
  readOnly: true,
  text: 'prompt',
  runs: [{ author: 'human', text: 'prompt' }],
  ends: [6],
  composition: shared.composition,
  textStyle: { fontFamily: 'serif', fontSize: 17, lineHeight: 27 },
  headerHeight: 80,
  topGap: 16,
  sink: shared.sink,
  generationSettlement: 0,
  ...overrides,
});
const shared = {
  composition: { end() {}, settle: async () => {} },
  sink: {} as BufferWebEditorProps['sink'],
};

test('a stopped draw gives the page the saved document before unlocking it', async () => {
  const { create } = require('react-test-renderer');
  let page!: { update(element: unknown): void; unmount(): void };
  await act(() => {
    page = create(createElement(BufferWebEditor, props()));
  });
  await act(() => mockReceive({ nativeEvent: { data: '{"type":"ready"}' } }));
  const patch = {
    draw: 1,
    slot: 0,
    sequence: 1,
    baseLength: 6,
    text: ' par',
  };
  await act(() =>
    page.update(
      createElement(BufferWebEditor, props({ generationPatch: patch }))
    )
  );
  // Losing the patch alone says nothing about what was saved.
  await act(() => page.update(createElement(BufferWebEditor, props())));
  expect(mockSent.map((message) => message.type)).not.toContain(
    'generationCommit'
  );
  mockSent.length = 0;

  await act(() =>
    page.update(
      createElement(
        BufferWebEditor,
        props({
          readOnly: false,
          generationSettlement: 1,
          text: 'prompt partial',
          runs: [
            { author: 'human', text: 'prompt' },
            { author: 'model', text: ' partial' },
          ],
          ends: [14],
        })
      )
    )
  );
  expect(mockSent).toEqual([
    {
      type: 'generationCommit',
      epoch: 1,
      text: 'prompt partial',
      modelRanges: [[6, 14]],
      ends: [14],
    },
    { type: 'readOnly', epoch: 1, readOnly: false },
  ]);
  await act(() => page.unmount());
});
