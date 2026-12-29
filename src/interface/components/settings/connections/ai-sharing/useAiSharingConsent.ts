import { useCallback, useEffect, useState } from 'react';
import { useAppServices } from '@interface/composition';

type ConsentStatus = 'loading' | 'needed' | 'agreed';

/**
 * Whether the user has agreed to their text going to AI providers: one
 * agreement for the whole app. Read each time the key sheet opens, since
 * another provider's sheet may have recorded it. Only `agree` records
 * anything, so closing the sheet asks again next time. If the stored answer
 * can't be read, it asks.
 */
export const useAiSharingConsent = (visible: boolean) => {
  const { userPreferencesRepo } = useAppServices().repositories;
  const [status, setStatus] = useState<ConsentStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }
    let active = true;
    setError(null);
    userPreferencesRepo.get().then(
      (preferences) => {
        if (active) {
          setStatus(preferences.aiSharingAgreedAt ? 'agreed' : 'needed');
        }
      },
      () => {
        if (active) {
          setStatus('needed');
        }
      }
    );
    return () => {
      active = false;
    };
  }, [userPreferencesRepo, visible]);

  const agree = useCallback(async () => {
    setError(null);
    try {
      await userPreferencesRepo.update({ aiSharingAgreedAt: new Date() });
      setStatus('agreed');
    } catch {
      setError("Your answer couldn't be saved. Try again.");
    }
  }, [userPreferencesRepo]);

  return { status, error, agree };
};
