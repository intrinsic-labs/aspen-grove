import { Annotation, EditorState, Transaction } from '@codemirror/state';
import type { GenerationPatchMessage } from '../../src/interface/components/buffer/android/web-editor-protocol';
import { breaksField, setBreaks } from './line-separators';
import { modelRangesField, setModelRanges } from './model-ranges';
import { splitSeparators, toPageOffset, type Break } from './separators';

export type AppliedGeneration = {
  readonly draw: number;
  readonly slot: number;
  readonly sequence: number;
  readonly base: number;
  readonly end: number;
};

export const generationUpdate = Annotation.define<boolean>();

export const generationTransaction = (
  state: EditorState,
  patch: GenerationPatchMessage,
  current?: AppliedGeneration
): {
  readonly transaction: Transaction;
  readonly applied: AppliedGeneration;
} | null => {
  if (
    current &&
    current.draw === patch.draw &&
    current.slot === patch.slot &&
    patch.sequence <= current.sequence
  ) {
    return null;
  }
  const breaks = state.field(breaksField);
  const base = toPageOffset(breaks, patch.baseLength);
  const replaceTo =
    current && current.draw === patch.draw ? current.end : state.doc.length;
  if (base > state.doc.length || replaceTo < base) return null;
  const suffix = splitSeparators(patch.text);
  const end = base + suffix.text.length;
  const keptBreaks = breaks.filter(([position]) => position < base);
  const addedBreaks = suffix.breaks.map(([position, kind]): Break => [
    base + position,
    kind,
  ]);
  const keptRanges = state
    .field(modelRangesField)
    .filter(([from]) => from < base)
    .map(([from, to]) => [from, Math.min(to, base)] as const)
    .filter(([from, to]) => to > from);
  const transaction = state.update({
    changes: { from: base, to: replaceTo, insert: suffix.text },
    effects: [
      setBreaks.of([...keptBreaks, ...addedBreaks]),
      setModelRanges.of([
        ...keptRanges,
        ...(end > base ? ([[base, end]] as const) : []),
      ]),
    ],
    annotations: [
      Transaction.addToHistory.of(false),
      generationUpdate.of(true),
    ],
  });
  return {
    transaction,
    applied: {
      draw: patch.draw,
      slot: patch.slot,
      sequence: patch.sequence,
      base,
      end,
    },
  };
};
