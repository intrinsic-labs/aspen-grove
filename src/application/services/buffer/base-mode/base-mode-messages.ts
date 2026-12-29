import type { CompletionRequest } from '@application/services/llm';
import { documentCue } from './document-cue';

/** Chat APIs refuse an empty message, so a blank page is described instead. */
const BLANK_DOCUMENT = '[The document is blank.]';
const BLANK_NOTE =
  'The document is blank so far. Begin it: write its opening, and nothing about it being blank.';

const cueNote = (
  cue: string
): string => `The document stops right after this: ${cue}
Begin your output with exactly that, ${cue}, and carry straight on from it. It marks where you join, and the app removes it.`;

/**
 * The chat form of a literal prompt: the document is the user message as it
 * stands, and the system message is the user's prompt plus the join
 * instruction the app needs (`createDocumentSeam` removes what it asks for).
 */
export const baseModeMessages = (
  document: string,
  prompt: string,
  askForCue = true
): Pick<CompletionRequest, 'messages' | 'systemPrompt'> => {
  const cue = documentCue(document);
  const note = cue === null ? BLANK_NOTE : askForCue ? cueNote(cue) : null;
  return {
    systemPrompt: [prompt.trim(), note].filter(Boolean).join('\n\n'),
    messages: [
      { role: 'user', content: cue === null ? BLANK_DOCUMENT : document },
    ],
  };
};
