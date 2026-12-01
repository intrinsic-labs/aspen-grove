import { bufferChoiceRow } from './buffer-control-layout';

test('the controls keep their height from streaming to settled', () => {
  const streaming = bufferChoiceRow(false);
  const settled = bufferChoiceRow(true);

  expect(streaming.choiceVisible).toBe(false);
  expect(settled.choiceVisible).toBe(true);
  expect(streaming.minHeight).toBe(settled.minHeight);
});
