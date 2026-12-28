import React from 'react';
import { Modal, View, Text, ActivityIndicator } from 'react-native';

interface SubmittingOverlayProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
}

/**
 * Full-screen translucent overlay displayed while an upload or critical POST
 * request is in progress. Absorbs accidental taps on Back or submit buttons
 * so users don't interrupt an active submission or trigger duplicates.
 */
const SubmittingOverlay: React.FC<SubmittingOverlayProps> = ({
  visible,
  title = 'Submitting...',
  subtitle = "Please don't close or leave this screen",
}) => {
  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={() => {
        // Intentionally blocked while submission is in progress
      }}
    >
      <View
        className="flex-1 items-center justify-center px-8"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
      >
        <View
          className="w-full max-w-[300px] bg-white rounded-3xl px-6 py-7 items-center"
          style={{
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.2,
            shadowRadius: 20,
            elevation: 10,
          }}
        >
          <View className="w-14 h-14 rounded-2xl bg-red-50 items-center justify-center mb-4">
            <ActivityIndicator size="large" color="#D30309" />
          </View>
          <Text className="text-base font-NunitoExtraBold text-slate-900 text-center">
            {title}
          </Text>
          <Text className="text-xs font-NunitoMedium text-slate-500 text-center mt-1.5 leading-5">
            {subtitle}
          </Text>
        </View>
      </View>
    </Modal>
  );
};

export default React.memo(SubmittingOverlay);
