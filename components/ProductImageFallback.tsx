import React from 'react';
import { View, Text, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const OGA_LOGO = require('@/assets/images/adaptive-icon.png');

interface ProductImageFallbackProps {
  /** Use compact mode for small thumbnails (e.g. cart / order item rows) */
  compact?: boolean;
  /** Optional custom label under the logo */
  label?: string;
}

/**
 * Branded Oga Mechanic fallback placeholder displayed whenever a product
 * has no uploaded image or its image URL fails to load.
 */
const ProductImageFallback: React.FC<ProductImageFallbackProps> = ({
  compact = false,
  label = 'OGA MECHANIC',
}) => {
  return (
    <LinearGradient
      colors={['#FFF5F5', '#F8FAFC', '#F1F5F9']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Subtle decorative rings */}
      <View
        style={{
          position: 'absolute',
          width: compact ? 70 : 128,
          height: compact ? 70 : 128,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: 'rgba(211, 3, 9, 0.08)',
        }}
      />
      {!compact && (
        <View
          style={{
            position: 'absolute',
            width: 172,
            height: 172,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: 'rgba(211, 3, 9, 0.04)',
          }}
        />
      )}

      {/* Centered Oga Mechanic logo */}
      <Image
        source={OGA_LOGO}
        style={{
          width: compact ? 34 : 58,
          height: compact ? 34 : 58,
        }}
        resizeMode="contain"
      />

      {!compact && (
        <Text
          style={{
            marginTop: 8,
            fontSize: 10,
            letterSpacing: 1.4,
            color: '#94A3B8',
            fontFamily: 'Nunito-ExtraBold',
          }}
          numberOfLines={1}
        >
          {label}
        </Text>
      )}
    </LinearGradient>
  );
};

export default React.memo(ProductImageFallback);
