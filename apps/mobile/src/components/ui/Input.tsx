import React from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { CALIFNCO_COLORS, CALIFNCO_RADII } from '@califnco/shared';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
}

export function Input({ label, error, style, ...props }: InputProps) {
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={CALIFNCO_COLORS.textSecondary}
        style={[
          styles.input,
          error ? { borderColor: CALIFNCO_COLORS.error } : null,
          style,
        ]}
        {...props}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: CALIFNCO_COLORS.textPrimary,
    marginBottom: 6,
  },
  input: {
    minHeight: 46,
    backgroundColor: CALIFNCO_COLORS.surface,
    borderWidth: 1,
    borderColor: CALIFNCO_COLORS.border,
    borderRadius: CALIFNCO_RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: CALIFNCO_COLORS.textPrimary,
  },
  error: {
    marginTop: 4,
    fontSize: 12,
    color: CALIFNCO_COLORS.error,
  },
});
