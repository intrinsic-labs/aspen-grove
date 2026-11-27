import { EditorState } from '@codemirror/state';
import { history, undoDepth } from '@codemirror/commands';
import type { GenerationPatchMessage } from '../../src/interface/components/buffer/android/web-editor-protocol';
import { lineSeparators } from './line-separators';
import { modelRanges } from './model-ranges';
import { generationTransaction } from './generation-patch';

const patch = (sequence: number, text: string): GenerationPatchMessage => ({
  type: 'generationPatch',
  epoch: 4,
  draw: 9,
  slot: 0,
  sequence,
  baseLength: 6,
  text,
});

test('an append patch leaves selection and undo history untouched', () => {
  const state = EditorState.create({
    doc: 'prompt',
    selection: { anchor: 2, head: 4 },
    extensions: [history(), lineSeparators([]), modelRanges([])],
  });
  const applied = generationTransaction(state, patch(1, ' result'))!;
  expect(applied.transaction.state.doc.toString()).toBe('prompt result');
  expect(applied.transaction.state.selection).toEqual(state.selection);
  expect(undoDepth(applied.transaction.state)).toBe(undoDepth(state));
});

test('a duplicate generation sequence number is ignored', () => {
  const state = EditorState.create({
    doc: 'prompt',
    extensions: [history(), lineSeparators([]), modelRanges([])],
  });
  const first = generationTransaction(state, patch(1, ' result'))!;
  expect(
    generationTransaction(
      first.transaction.state,
      patch(1, ' result'),
      first.applied
    )
  ).toBeNull();
});
