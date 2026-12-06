import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/src/theme/theme-store';
import { radii, tabularNumberStyle } from '@/src/theme/tokens';

export interface KpiCardProps {
  label: string;
  value: string;
  sublabel?: string;
  icon?: LucideIcon;
  highlight?: 'none' | 'accent' | 'danger' | 'success';
  onPress?: () => void;
}

/**
 * 2×2 网格紧凑 KPI 卡片（等宽数字、自动熔断 > 0 时可切 danger 高亮）
 */
export function KpiCard({
  label,
  value,
  sublabel,
  icon: Icon,
  highlight = 'none',
  onPress,
}: KpiCardProps) {
  const { palette } = useTheme();

  const colors = (() => {
    switch (highlight) {
      case 'accent':
        return {
          bg: palette.surface,
          border: palette.accentBorder,
          valueColor: palette.accent,
          iconColor: palette.accent,
        };
      case 'danger':
        return {
          bg: palette.dangerSoft,
          border: palette.dangerBorder,
          valueColor: palette.danger,
          iconColor: palette.danger,
        };
      case 'success':
        return {
          bg: palette.surface,
          border: palette.successBorder,
          valueColor: palette.success,
          iconColor: palette.success,
        };
      case 'none':
      default:
        return {
          bg: palette.surface,
          border: palette.border,
          valueColor: palette.text,
          iconColor: palette.muted,
        };
    }
  })();

  const content = (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.topRow}>
        <Text
          numberOfLines={1}
          style={[styles.label, { color: palette.muted }]}
        >
          {label}
        </Text>
        {Icon ? <Icon size={14} color={colors.iconColor} /> : null}
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.value, tabularNumberStyle, { color: colors.valueColor }]}
      >
        {value}
      </Text>
      {sublabel ? (
        <Text
          numberOfLines={1}
          style={[styles.sublabel, { color: palette.faint }]}
        >
          {sublabel}
        </Text>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          styles.flexItem,
          { opacity: pressed ? 0.82 : 1 },
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.flexItem}>{content}</View>;
}

const styles = StyleSheet.create({
  flexItem: {
    flex: 1,
    minWidth: '46%',
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  value: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  sublabel: {
    fontSize: 11,
  },
});
