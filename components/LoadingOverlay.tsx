import React from 'react';
import Animated, { useSharedValue, withSpring, withTiming, useAnimatedStyle } from 'react-native-reanimated';
import LoadingSpinner from './LoadingSpinner';

interface LoadingOverlayProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  color?: string;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  visible,
  title = "Loading...",
  subtitle = "Please wait a moment",
}) => {
  const scale = useSharedValue(0.85);
  const opacity = useSharedValue(0);
  const backgroundOpacity = useSharedValue(0);

  React.useEffect(() => {
    if (visible) {
      scale.value = withSpring(1, { damping: 15, stiffness: 120 });
      opacity.value = withTiming(1, { duration: 250 });
      backgroundOpacity.value = withTiming(1, { duration: 200 });
    } else {
      scale.value = withTiming(0.9, { duration: 150 });
      opacity.value = withTiming(0, { duration: 150 });
      backgroundOpacity.value = withTiming(0, { duration: 150 });
    }
  }, [visible]);

  const backgroundStyle = useAnimatedStyle(() => ({
    opacity: backgroundOpacity.value,
  }));

  const modalStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  if (!visible) return null;

  return (
    <Animated.View 
      style={backgroundStyle}
      className="absolute inset-0 bg-black/30 backdrop-blur-md items-center justify-center z-50 px-6"
    >
      <Animated.View 
        style={modalStyle}
        className="bg-white rounded-3xl p-6 items-center shadow-2xl border border-gray-100 max-w-sm w-full"
      >
        <LoadingSpinner
          message={title}
          subMessage={subtitle}
          size="medium"
          variant="inline"
        />
      </Animated.View>
    </Animated.View>
  );
};

export default LoadingOverlay;

