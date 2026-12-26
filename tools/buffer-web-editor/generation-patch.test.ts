import { EditorState } from '@codemirror/state';
import { history, undoDepth } from '@codemirror/commands';
import type { GenerationPatchMessage } from '../../src/interface/components/buffer/android/web-editor-protocol';
import { breaksField, lineSeparators } from './line-separators';
import { modelRanges, modelRangesField } from './model-ranges';
import { restoreSeparators } from './separators';
import {
  generationSettlement,
  generationTransaction,
} from './generation-patch';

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

const settled = (
  before: string,
  message: { text: string; modelRanges: [number, number][] },
  selection = { anchor: 2, head: 4 }
) => {
  const state = EditorState.create({
    doc: before,
    selection,
    extensions: [history(), lineSeparators([]), modelRanges([])],
  });
  const next = generationSettlement(state, {
    type: 'generationCommit',
    epoch: 4,
    ends: [message.text.length],
    ...message,
  }).state;
  expect(undoDepth(next)).toBe(undoDepth(state));
  return next;
};

test.each([
  ['a stopped draw saved more than was shown', 'prompt par', 'prompt partial'],
  ['a failed draw saved nothing', 'prompt partial', 'prompt'],
  ['nothing changed', 'prompt result', 'prompt result'],
])('%s: the page ends on the host text', (_name, before, text) => {
  const modelRange: [number, number][] =
    text.length > 6 ? [[6, text.length]] : [];
  const next = settled(before, { text, modelRanges: modelRange });
  expect(next.doc.toString()).toBe(text);
  expect(next.field(modelRangesField)).toEqual(modelRange);
  expect(next.selection.main).toMatchObject({ anchor: 2, head: 4 });
});

test('settling restores the exact line separators and their offsets', () => {
  const text = 'one\r\ntwo\rthree';
  const next = settled('one\ntw', { text, modelRanges: [[5, text.length]] });
  expect(restoreSeparators(next.doc.toString(), next.field(breaksField))).toBe(
    text
  );
  expect(next.field(modelRangesField)).toEqual([[4, 13]]);
});
