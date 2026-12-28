import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppDispatch } from '../../../store';
import { addSelfInsertedE2EESecretKey } from '../../../store/slices/roomSettingsSlice';
import { useAppContext } from '../../../components/app/AppProvider';

export interface E2EEKeyController {
  submit: (secretKey: string) => string | undefined;
}

export const useE2EEKeyController = (): E2EEKeyController => {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const { openConnection } = useAppContext();

  const submit = useCallback(
    (secretKey: string): string | undefined => {
      if (!secretKey) {
        return t('notifications.e2ee-empty-key-msg');
      }

      // Pass the plain text secret. Key derivation will be handled later.
      // this password will clean up as soon as key generation is completed
      dispatch(addSelfInsertedE2EESecretKey(secretKey));
      openConnection();
      return undefined;
    },
    [dispatch, openConnection, t],
  );

  return { submit };
};
