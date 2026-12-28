import React from 'react';
import { Image as RNImage, ImageStyle, StyleProp } from 'react-native';

let ExpoImage: any = null;
try {
  // Use expo-image when the native module is available (production & rebuilt dev clients)
  const mod = require('expo-image');
  if (mod?.Image) {
    ExpoImage = mod.Image;
  }
} catch {
  ExpoImage = null;
}

interface CachedImageProps {
  source: any;
  className?: string;
  style?: StyleProp<ImageStyle>;
  contentFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
  transition?: number;
  recyclingKey?: string;
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  onError?: () => void;
}

/**
 * Drop-in disk & memory cached image powered by `expo-image` (`cachePolicy="memory-disk"`),
 * with automatic fallback to React Native `<Image>` when running in an older dev client.
 */
const CachedImage: React.FC<CachedImageProps> = ({
  source,
  className,
  style,
  contentFit = 'cover',
  transition = 180,
  recyclingKey,
  onLoadStart,
  onLoadEnd,
  onError,
}) => {
  if (ExpoImage) {
    return (
      <ExpoImage
        source={source}
        className={className}
        style={[{ width: '100%', height: '100%' }, style]}
        contentFit={contentFit}
        cachePolicy="memory-disk"
        transition={transition}
        recyclingKey={recyclingKey}
        onLoadStart={onLoadStart}
        onLoadEnd={onLoadEnd}
        onError={onError}
      />
    );
  }

  return (
    <RNImage
      source={source}
      className={className}
      style={style}
      resizeMode={contentFit === 'contain' ? 'contain' : 'cover'}
      onLoadStart={onLoadStart}
      onLoadEnd={onLoadEnd}
      onError={onError}
    />
  );
};

export default React.memo(CachedImage);
