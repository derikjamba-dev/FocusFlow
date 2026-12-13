import React from 'react';
import { Image, StyleProp, ImageStyle } from 'react-native';

interface LogoProps {
  size?: number;
  style?: StyleProp<ImageStyle>;
}

export function Logo({ size = 32, style }: LogoProps) {
  return (
    <Image
      source={require('../../../assets/icon.png')}
      style={[{ width: size, height: size }, style]}
      accessible={false}
      accessibilityIgnoresInvertColors
    />
  );
}
