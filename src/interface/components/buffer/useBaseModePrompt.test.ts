import { DEFAULT_BASE_MODE_PROMPT } from '@application/services/buffer/base-mode';
import type { ULID } from '@domain/value-objects';
import { act, renderHook } from '@interface/test-support/render-hook';
import { useBaseModePrompt } from './useBaseModePrompt';

const treeId = '01KTREE0000000000000000000' as ULID;
let mockStored: string | undefined;
const mockUpdate = jest.fn(
  async (input: { changes: { systemContext: string } }) => {
    mockStored = input.changes.systemContext;
  }
);
const mockServices = {
  repositories: {
    treeRepo: {
      findById: async () => ({ systemContext: mockStored }),
      update: mockUpdate,
    },
  },
};
jest.mock('@interface/composition', () => ({
  useAppServices: () => mockServices,
}));

const open = async () => {
  const hook = renderHook(useBaseModePrompt, treeId);
  await act(async () => {});
  return hook;
};

beforeEach(() => {
  mockStored = undefined;
  mockUpdate.mockClear();
});

it('opens on the default and stores only a changed prompt', async () => {
  const hook = await open();
  expect(hook.result.current.text).toBe(DEFAULT_BASE_MODE_PROMPT);
  await hook.unmount();
  expect(mockUpdate).not.toHaveBeenCalled();

  const edited = await open();
  await act(() => edited.result.current.onChangeText('Just continue.'));
  await edited.unmount();
  await act(async () => {});
  expect(mockStored).toBe('Just continue.');
  const reopened = await open();
  expect(reopened.result.current.text).toBe('Just continue.');
  await reopened.unmount();
});

it('resets to the default, stored as blank', async () => {
  mockStored = 'Just continue.';
  const hook = await open();
  await act(() => hook.result.current.reset());
  expect(hook.result.current.text).toBe(DEFAULT_BASE_MODE_PROMPT);
  await hook.unmount();
  await act(async () => {});
  expect(mockStored).toBe('');
});

it('stays blank while clearing, then opens on the default', async () => {
  mockStored = 'Just continue.';
  const hook = await open();
  await act(() => hook.result.current.onChangeText(''));
  expect(hook.result.current.text).toBe('');
  await hook.unmount();
  await act(async () => {});
  const reopened = await open();
  expect(reopened.result.current.text).toBe(DEFAULT_BASE_MODE_PROMPT);
  await reopened.unmount();
});
