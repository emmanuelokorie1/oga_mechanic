import React, { useRef, useEffect } from 'react';
import { View, Text, Animated, Easing } from 'react-native';
import { icons } from '@/constants';

interface LoadingSpinnerProps {
  message?: string;
  subMessage?: string;
  size?: 'small' | 'medium' | 'large';
  showLogo?: boolean;
  logoSize?: number;
  variant?: 'default' | 'overlay' | 'inline';
  color?: 'primary' | 'white' | 'gray';
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  message,
  subMessage,
  size = 'medium',
  showLogo = true,
  logoSize,
  variant = 'default',
  color = 'primary',
}) => {
  const spinValue = useRef(new Animated.Value(0)).current;
  const pulseValue = useRef(new Animated.Value(1)).current;
  const glowValue = useRef(new Animated.Value(0.4)).current;

  // Staggered dots animation values
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Continuous smooth rotation for outer ring
    const spinAnim = Animated.loop(
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 1200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    spinAnim.start();

    // Gentle breathing pulse for core
    const pulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseValue, {
          toValue: 1.05,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseValue, {
          toValue: 0.98,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulseAnim.start();

    // Subtle glow opacity animation
    const glowAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(glowValue, {
          toValue: 0.85,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(glowValue, {
          toValue: 0.35,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    glowAnim.start();

    // Staggered wave animation for the 3 dots
    const createDotWave = (dot: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, {
            toValue: 1,
            duration: 350,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0,
            duration: 350,
            easing: Easing.in(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.delay(Math.max(0, 600 - delay)),
        ])
      );
    };

    const dot1Anim = createDotWave(dot1, 0);
    const dot2Anim = createDotWave(dot2, 160);
    const dot3Anim = createDotWave(dot3, 320);

    dot1Anim.start();
    dot2Anim.start();
    dot3Anim.start();

    return () => {
      spinAnim.stop();
      pulseAnim.stop();
      glowAnim.stop();
      dot1Anim.stop();
      dot2Anim.stop();
      dot3Anim.stop();
    };
  }, [spinValue, pulseValue, glowValue, dot1, dot2, dot3]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  // Size configurations
  const sizeConfig = {
    small: {
      ring: 56,
      container: 40,
      logo: 20,
      borderWidth: 2.5,
      text: 'text-sm',
      subText: 'text-xs',
      dotSize: 'w-1.5 h-1.5',
      spacing: 'mb-3',
    },
    medium: {
      ring: 80,
      container: 58,
      logo: 28,
      borderWidth: 3,
      text: 'text-base',
      subText: 'text-xs',
      dotSize: 'w-2 h-2',
      spacing: 'mb-4',
    },
    large: {
      ring: 104,
      container: 74,
      logo: 38,
      borderWidth: 3.5,
      text: 'text-lg',
      subText: 'text-sm',
      dotSize: 'w-2.5 h-2.5',
      spacing: 'mb-5',
    },
  };

  const colorConfig = {
    primary: {
      track: '#FEE2E2',
      spinner: '#D30309',
      glowBg: 'bg-red-500/10',
      coreBg: '#FFFFFF',
      coreBorder: '#FEE2E2',
      text: 'text-gray-900',
      subText: 'text-gray-500',
      dotActive: 'bg-red-600',
    },
    white: {
      track: 'rgba(255, 255, 255, 0.2)',
      spinner: '#FFFFFF',
      glowBg: 'bg-white/10',
      coreBg: 'rgba(255, 255, 255, 0.2)',
      coreBorder: 'rgba(255, 255, 255, 0.3)',
      text: 'text-white',
      subText: 'text-white/80',
      dotActive: 'bg-white',
    },
    gray: {
      track: '#E5E7EB',
      spinner: '#4B5563',
      glowBg: 'bg-gray-500/10',
      coreBg: '#FFFFFF',
      coreBorder: '#E5E7EB',
      text: 'text-gray-900',
      subText: 'text-gray-500',
      dotActive: 'bg-gray-700',
    },
  };

  const config = sizeConfig[size];
  const colors = colorConfig[color];

  // Variant styles
  const containerStyles = {
    default: 'flex-1 items-center justify-center px-6',
    overlay: 'absolute inset-0 items-center justify-center bg-white/90 z-50 px-6 backdrop-blur-sm',
    inline: 'items-center justify-center py-6 px-4',
  };

  const getDotStyle = (dot: Animated.Value) => ({
    transform: [
      {
        translateY: dot.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -4],
        }),
      },
      {
        scale: dot.interpolate({
          inputRange: [0, 1],
          outputRange: [0.85, 1.2],
        }),
      },
    ],
    opacity: dot.interpolate({
      inputRange: [0, 1],
      outputRange: [0.35, 1],
    }),
  });

  const parentDimension = config.ring + 16;

  return (
    <View className={containerStyles[variant]}>
      <View className="items-center">
        {/* Core Orbital Spinner (Concentric Stack) */}
        <View 
          style={{ width: parentDimension, height: parentDimension }}
          className={`items-center justify-center relative ${config.spacing}`}
        >
          {/* Ambient Glow */}
          <Animated.View
            style={{
              position: 'absolute',
              width: config.ring + 10,
              height: config.ring + 10,
              borderRadius: (config.ring + 10) / 2,
              opacity: glowValue,
            }}
            className={`rounded-full ${colors.glowBg}`}
          />

          {/* Static Track Ring */}
          <View
            style={{
              position: 'absolute',
              width: config.ring,
              height: config.ring,
              borderRadius: config.ring / 2,
              borderColor: colors.track,
              borderWidth: config.borderWidth,
            }}
          />

          {/* Rotating Spinner Arc */}
          <Animated.View
            style={{
              position: 'absolute',
              transform: [{ rotate: spin }],
              width: config.ring,
              height: config.ring,
              borderRadius: config.ring / 2,
              borderColor: 'transparent',
              borderTopColor: colors.spinner,
              borderRightColor: colors.spinner,
              borderWidth: config.borderWidth,
            }}
          />

          {/* Pulsing Frosted Center Container */}
          <Animated.View
            style={{
              position: 'absolute',
              transform: [{ scale: pulseValue }],
              width: config.container,
              height: config.container,
              borderRadius: config.container / 2,
              backgroundColor: colors.coreBg,
              borderColor: colors.coreBorder,
              borderWidth: 1.5,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.06,
              shadowRadius: 4,
              elevation: 2,
            }}
            className="items-center justify-center"
          >
            {showLogo && (
              <icons.logo width={logoSize || config.logo} height={logoSize || config.logo} />
            )}
          </Animated.View>
        </View>

        {/* Text Messaging */}
        {(message || subMessage) && (
          <View className="items-center px-4 max-w-[280px]">
            {message ? (
              <Text className={`${config.text} font-NunitoExtraBold ${colors.text} text-center tracking-tight`}>
                {message}
              </Text>
            ) : null}

            {subMessage ? (
              <Text className={`${config.subText} font-NunitoMedium ${colors.subText} text-center leading-4 mt-1.5`}>
                {subMessage}
              </Text>
            ) : null}
          </View>
        )}

        {/* Staggered Wave Progress Dots */}
        <View className="flex-row items-center mt-3 space-x-2 gap-2">
          {[dot1, dot2, dot3].map((dot, index) => (
            <Animated.View
              key={index}
              style={getDotStyle(dot)}
              className={`${config.dotSize} rounded-full ${colors.dotActive}`}
            />
          ))}
        </View>
      </View>
    </View>
  );
};

export default LoadingSpinner;

