import { documentCue } from './document-cue';
import { createDocumentSeam } from './document-seam';
import { createLengthLimit } from './length-limit';
import { stripLeadingThinking } from './strip-leading-thinking';
import type { TextStage } from './text-stage';

const run = (stage: TextStage, pieces: readonly string[]) =>
  pieces.map((piece) => stage.push(piece)).join('') + stage.end();

/** However the reply is split, the joined document must come out the same. */
const joined = (document: string, reply: string) => {
  const whole = document + run(createDocumentSeam(document), [reply]);
  const split = document + run(createDocumentSeam(document), [...reply]);
  expect(split).toBe(whole);
  return whole;
};

describe('documentCue', () => {
  it.each([
    ['The snow fell', 'fell'],
    ['The snow fell \n', 'fell'],
    ['He sat on a', 'on a'],
    ['a', 'a'],
    [' \n ', null],
    [
      '昔々あるところにおじいさんとおばあさんが住んでいましたとさ',
      'さんが住んでいましたとさ',
    ],
  ])('%j ends in %j', (document, cue) => {
    expect(documentCue(document)).toBe(cue);
  });
});

describe('createDocumentSeam', () => {
  it.each([
    // Repeated as asked: the join is exact.
    ['The snow fell', 'fell softly.', 'The snow fell softly.'],
    ['The snow fell', '\u200bfell, then', 'The snow fell, then'],
    ['a cardboard cas', 'cardboard castle stood', 'a cardboard castle stood'],
    ['The snow fell ', 'fell softly', 'The snow fell softly'],
    ['He left.\n\n', 'left.\n\nThen', 'He left.\n\nThen'],
    ['def f():\n', 'f():\n    return 1', 'def f():\n    return 1'],
    ['def f():\n    ', 'f():\n    return 1', 'def f():\n    return 1'],
    // Not repeated: only the spacing is repaired.
    ['The snow fell', 'softly', 'The snow fell softly'],
    ['The snow fell', ' softly', 'The snow fell softly'],
    ['The snow fell ', ' softly', 'The snow fell softly'],
    ['The snow fell', ', then', 'The snow fell, then'],
    ['She said, “', 'Come in', 'She said, “Come in'],
    ['a lamp in her ha', 'nd, watching', 'a lamp in her hand, watching'],
    ['the lamp', 'still lit', 'the lamp still lit'],
    ['猫が座って', 'いた', '猫が座っていた'],
    // A blank page.
    ['', '\n Once', 'Once'],
  ])('%j + %j', (document, reply, expected) => {
    expect(joined(document, reply)).toBe(expected);
  });

  it('adds nothing when the reply stops while repeating the last word', () => {
    expect(joined('The snow fell', 'fe')).toBe('The snow fell');
  });
});

describe('createLengthLimit', () => {
  it('finishes the word it stops in, and says it stopped', () => {
    const limit = createLengthLimit(2);
    expect(run(limit, ['the branches', ' sway'])).toBe('the branches');
    expect(limit.reached()).toBe(true);
  });

  it('counts a Japanese character as a token', () => {
    expect(run(createLengthLimit(3), ['猫が座っていた'])).toBe('猫が座');
  });

  it('is not reached by text that fits', () => {
    const limit = createLengthLimit(50);
    expect(run(limit, ['short', ' text'])).toBe('short text');
    expect(limit.reached()).toBe(false);
  });

  it('cuts a word that never ends', () => {
    expect(run(createLengthLimit(1), ['x'.repeat(500)]).length).toBe(36);
  });
});

describe('stripLeadingThinking', () => {
  it.each([
    ['<think>\nHmm.\n</think>\n\nfell', 'fell'],
    ['<think>never closed', ''],
    ['<thin', '<thin'],
    ['a <think> later', 'a <think> later'],
    [' plain', ' plain'],
  ])('%j gives %j', (reply, expected) => {
    expect(run(stripLeadingThinking(), [reply])).toBe(expected);
    expect(run(stripLeadingThinking(), [...reply])).toBe(expected);
  });
});
