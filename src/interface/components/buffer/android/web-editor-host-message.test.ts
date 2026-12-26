import { encodeHostMessage } from './web-editor-protocol';
import { parseHostMessage } from './web-editor-host-message';

const style = {
  fontFamily: 'serif',
  fontSize: 17,
  lineHeight: 27,
  paddingTop: 96,
  paddingHorizontal: 24,
  paddingBottom: 24,
  humanColor: 'white',
  modelColor: 'blue',
  placeholderColor: 'gray',
  backgroundColor: 'black',
  placeholder: 'Start writing',
  diagnostics: false,
} as const;

test('a style message round-trips through the host protocol', () => {
  const message = { type: 'style', style } as const;
  expect(parseHostMessage(encodeHostMessage(message))).toEqual(message);
});

test('a generation patch round-trips through the host protocol', () => {
  const message = {
    type: 'generationPatch',
    epoch: 3,
    draw: 7,
    slot: 2,
    sequence: 4,
    baseLength: 12,
    text: ' literal suffix ',
  } as const;
  expect(parseHostMessage(encodeHostMessage(message))).toEqual(message);
});

test('a generation commit round-trips through the host protocol', () => {
  const message = {
    type: 'generationCommit',
    epoch: 3,
    text: 'one two\r\nabc',
    modelRanges: [[4, 12]],
    ends: [4, 12, 12],
  } as const;
  expect(parseHostMessage(encodeHostMessage(message))).toEqual(message);
});

test.each([
  { type: 'generationPatch', epoch: 1, draw: 1, slot: 0, sequence: 1, baseLength: 0 },
  { type: 'generationPatch', epoch: 1, draw: -1, slot: 0, sequence: 1, baseLength: 0, text: '' },
  { type: 'generationPatch', epoch: 1, draw: 1, slot: 0, sequence: 1.5, baseLength: 0, text: '' },
])('rejects malformed generation patches', (message) => {
  expect(parseHostMessage(JSON.stringify(message))).toBeNull();
});

test.each([
  { type: 'generationCommit', epoch: 1, text: '', modelRanges: [], ends: [] },
  { type: 'generationCommit', epoch: 1, text: '', modelRanges: [], ends: [2, 1] },
  { type: 'generationCommit', epoch: 1, text: '', modelRanges: [], ends: [1.5] },
  { type: 'generationCommit', epoch: 1, modelRanges: [], ends: [1] },
  { type: 'generationCommit', epoch: 1, text: 'a', ends: [1] },
  { type: 'generationCommit', epoch: 1, text: 'a', modelRanges: [[1, 0]], ends: [1] },
])('rejects malformed generation commits', (message) => {
  expect(parseHostMessage(JSON.stringify(message))).toBeNull();
});

test.each([
  { type: 'style' },
  { type: 'style', style: null },
  { type: 'style', style: { ...style, paddingTop: '96' } },
  { type: 'style', style: { ...style, placeholder: undefined } },
  { type: 'style', style: { ...style, diagnostics: 'false' } },
])('rejects malformed style messages', (message) => {
  expect(parseHostMessage(JSON.stringify(message))).toBeNull();
});
