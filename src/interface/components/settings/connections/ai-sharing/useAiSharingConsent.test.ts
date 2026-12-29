import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@interface/test-support/render-hook';
import { useAiSharingConsent } from './useAiSharingConsent';

const mockPreferences = {
  get: jest.fn<() => Promise<{ aiSharingAgreedAt?: Date }>>(),
  update: jest.fn<(changes: object) => Promise<object>>(),
};

jest.mock('@interface/composition', () => ({
  useAppServices: () => ({
    repositories: { userPreferencesRepo: mockPreferences },
  }),
}));

describe('useAiSharingConsent', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockPreferences.get.mockResolvedValue({});
    mockPreferences.update.mockResolvedValue({});
  });

  it('asks until the user agrees, and records only the agreement', async () => {
    const { result } = renderHook(useAiSharingConsent, true);
    expect(result.current.status).toBe('loading');
    await act(() => undefined);
    expect(result.current.status).toBe('needed');
    expect(mockPreferences.update).not.toHaveBeenCalled();

    await act(() => result.current.agree());

    expect(result.current.status).toBe('agreed');
    expect(mockPreferences.update).toHaveBeenCalledWith({
      aiSharingAgreedAt: expect.any(Date),
    });
  });

  it('does not ask again once agreed', async () => {
    mockPreferences.get.mockResolvedValue({ aiSharingAgreedAt: new Date() });
    const { result } = renderHook(useAiSharingConsent, true);
    await act(() => undefined);
    expect(result.current.status).toBe('agreed');
  });

  it('asks when the stored answer cannot be read', async () => {
    mockPreferences.get.mockRejectedValue(new Error('disk'));
    const { result } = renderHook(useAiSharingConsent, true);
    await act(() => undefined);
    expect(result.current.status).toBe('needed');
  });

  it('keeps asking when the agreement cannot be saved', async () => {
    mockPreferences.update.mockRejectedValue(new Error('disk'));
    const { result } = renderHook(useAiSharingConsent, true);
    await act(() => undefined);
    await act(() => result.current.agree());
    expect(result.current.status).toBe('needed');
    expect(result.current.error).toMatch(/Try again/);
  });
});
