import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CALIFNCO_COLORS, CALIFNCO_RADII } from '@califnco/shared';

interface StatusBadgeProps {
  label: string;
  tone?: 'success' | 'warning' | 'error' | 'info' | 'neutral';
}

export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  const palette = {
    success: { bg: CALIFNCO_COLORS.successBg, fg: CALIFNCO_COLORS.success },
    warning: { bg: CALIFNCO_COLORS.warningBg, fg: CALIFNCO_COLORS.warning },
    error: { bg: CALIFNCO_COLORS.errorBg, fg: CALIFNCO_COLORS.error },
    info: { bg: CALIFNCO_COLORS.infoBg, fg: CALIFNCO_COLORS.info },
    neutral: { bg: CALIFNCO_COLORS.surfaceMuted, fg: CALIFNCO_COLORS.textSecondary },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: CALIFNCO_RADII.pill,
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
});
