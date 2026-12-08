import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator } from 'react-native';
import { COLORS } from '../../theme';

interface SpinnerProps {
  padding?: number;
}

export function Spinner({ padding = 24 }: SpinnerProps) {
  return (
    <View style={[styles.container, { padding }]}>
      <ActivityIndicator size="large" color={COLORS.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center' },
});