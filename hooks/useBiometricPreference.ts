import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { biometricAuth, BiometricAvailability } from '@/utils/biometricAuth';
import { showToast } from '@/utils/toastUtils';

/**
 * Persisted toggle hook for Fingerprint / Face ID login in Profile -> Preferences.
 * Syncs with SecureStore via `biometricAuth` and verifies biometrics before enabling.
 */
export const useBiometricPreference = () => {
  const [isBiometricEnabled, setIsBiometricEnabled] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      biometricAuth
        .isBiometricEnabled()
        .then((enabled) => {
          if (mounted) setIsBiometricEnabled(enabled);
        })
        .catch(() => {});
      return () => {
        mounted = false;
      };
    }, [])
  );

  const toggleBiometric = useCallback(
    async (nextValue: boolean) => {
      if (isUpdating) return;
      setIsUpdating(true);

      try {
        if (nextValue) {
          const availability = await biometricAuth.checkAvailability();
          if (availability === BiometricAvailability.NOT_ENROLLED) {
            showToast.info(
              'Biometrics Not Set Up',
              'Enable Face ID or Fingerprint in your device settings first.'
            );
            setIsBiometricEnabled(false);
            return;
          }
          if (availability !== BiometricAvailability.AVAILABLE) {
            showToast.info(
              'Not Supported',
              'Biometric authentication is not available on this device.'
            );
            setIsBiometricEnabled(false);
            return;
          }

          const result = await biometricAuth.authenticate({
            title: 'Enable Fingerprint / Face ID',
            promptMessage: 'Verify your identity to enable biometric login',
            cancelLabel: 'Cancel',
          });

          if (!result.success) {
            setIsBiometricEnabled(false);
            return;
          }

          const saved = await biometricAuth.enableBiometric();
          setIsBiometricEnabled(saved);
          if (saved) {
            showToast.success(
              'Biometric Login Enabled',
              'You can use Fingerprint or Face ID next time you sign in.'
            );
          }
        } else {
          await biometricAuth.disableBiometric();
          await biometricAuth.clearCredentials();
          setIsBiometricEnabled(false);
          showToast.info('Biometric Login Disabled', 'Biometric login has been turned off.');
        }
      } catch {
        showToast.error('Could not update biometric preference. Please try again.');
      } finally {
        setIsUpdating(false);
      }
    },
    [isUpdating]
  );

  return {
    isBiometricEnabled,
    isUpdatingBiometric: isUpdating,
    toggleBiometric,
  };
};
