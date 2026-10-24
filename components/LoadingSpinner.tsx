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
    small: { logo: 26, container: 52, ring: 64, text: 'text-sm', subText: 'text-xs', dotSize: 'w-1.5 h-1.5' },
    medium: { logo: 38, container: 74, ring: 90, text: 'text-base', subText: 'text-xs', dotSize: 'w-2 h-2' },
    large: { logo: 52, container: 100, ring: 120, text: 'text-lg', subText: 'text-sm', dotSize: 'w-2.5 h-2.5' },
  };

  const colorConfig = {
    primary: {
      track: '#FEE2E2',
      spinner: '#D30309',
      glowBg: 'bg-red-500/10',
      coreBg: 'bg-white',
      coreBorder: 'border-red-100',
      text: 'text-gray-900',
      subText: 'text-gray-500',
      dotActive: 'bg-red-600',
    },
    white: {
      track: 'rgba(255, 255, 255, 0.15)',
      spinner: '#FFFFFF',
      glowBg: 'bg-white/10',
      coreBg: 'bg-white/20',
      coreBorder: 'border-white/30',
      text: 'text-white',
      subText: 'text-white/80',
      dotActive: 'bg-white',
    },
    gray: {
      track: '#E5E7EB',
      spinner: '#374151',
      glowBg: 'bg-gray-500/10',
      coreBg: 'bg-white',
      coreBorder: 'border-gray-200',
      text: 'text-gray-900',
      subText: 'text-gray-500',
      dotActive: 'bg-gray-800',
    },
  };

  const config = sizeConfig[size];
  const colors = colorConfig[color];

  // Variant styles
  const containerStyles = {
    default: 'flex-1 items-center justify-center bg-white px-6',
    overlay: 'absolute inset-0 items-center justify-center bg-white/90 z-50 px-6 backdrop-blur-sm',
    inline: 'items-center justify-center py-8 px-4',
  };

  const getDotStyle = (dot: Animated.Value) => ({
    transform: [
      {
        translateY: dot.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -5],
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

  return (
    <View className={containerStyles[variant]}>
      <View className="items-center">
        {/* Core Orbital Spinner */}
        <View 
          style={{ width: config.ring + 12, height: config.ring + 12 }}
          className="items-center justify-center relative mb-5"
        >
          {/* Ambient Glow */}
          <Animated.View
            style={{
              width: config.ring + 8,
              height: config.ring + 8,
              opacity: glowValue,
            }}
            className={`absolute rounded-full ${colors.glowBg}`}
          />

          {/* Static Track Ring */}
          <View
            style={{
              width: config.ring,
              height: config.ring,
              borderColor: colors.track,
              borderWidth: size === 'small' ? 2.5 : 3.5,
            }}
            className="rounded-full"
          />

          {/* Rotating Spinner Arc */}
          <Animated.View
            style={{
              transform: [{ rotate: spin }],
              width: config.ring,
              height: config.ring,
              borderColor: 'transparent',
              borderTopColor: colors.spinner,
              borderRightColor: colors.spinner,
              borderWidth: size === 'small' ? 2.5 : 3.5,
            }}
            className="absolute rounded-full"
          />

          {/* Pulsing Frosted Center Container */}
          <Animated.View
            style={{
              transform: [{ scale: pulseValue }],
              width: config.container,
              height: config.container,
            }}
            className={`rounded-full items-center justify-center ${colors.coreBg} border ${colors.coreBorder} shadow-sm shadow-black/5`}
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
        <View className="flex-row items-center mt-5 space-x-2 gap-2">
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

