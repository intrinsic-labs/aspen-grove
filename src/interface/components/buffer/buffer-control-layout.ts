import { bufferTokens } from '@/interface/ui/value-objects/tokens/buffer';

export const bufferChoiceRow = (choiceVisible: boolean) => ({
  choiceVisible,
  minHeight: bufferTokens.control.height,
});
