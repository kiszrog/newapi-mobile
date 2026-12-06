import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/src/theme/theme-store';
import { radii } from '@/src/theme/tokens';

export type BadgeTone =
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'muted';

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

export function StatusBadge({ label, tone = 'muted' }: StatusBadgeProps) {
  const { palette } = useTheme();

  const colors = (() => {
    switch (tone) {
      case 'accent':
        return {
          bg: palette.accentSoft,
          border: palette.accentBorder,
          text: palette.accent,
        };
      case 'success':
        return {
          bg: palette.successSoft,
          border: palette.successBorder,
          text: palette.success,
        };
      case 'warning':
        return {
          bg: palette.warningSoft,
          border: palette.warningBorder,
          text: palette.warning,
        };
      case 'danger':
        return {
          bg: palette.dangerSoft,
          border: palette.dangerBorder,
          text: palette.danger,
        };
      case 'info':
        return {
          bg: palette.infoSoft,
          border: palette.infoBorder,
          text: palette.info,
        };
      case 'muted':
      default:
        return {
          bg: palette.surfaceSoft,
          border: palette.border,
          text: palette.muted,
        };
    }
  })();

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
        },
      ]}
    >
      <Text numberOfLines={1} style={[styles.text, { color: colors.text }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
  },
});
