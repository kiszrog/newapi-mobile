import type { LucideIcon } from 'lucide-react-native';
import { ChevronDown } from 'lucide-react-native';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/src/theme/theme-store';
import { radii } from '@/src/theme/tokens';

export interface FilterChipProps {
  label: string;
  active?: boolean;
  onPress: () => void;
  icon?: LucideIcon;
  chevron?: boolean;
  count?: number;
  tone?: 'default' | 'accent' | 'danger';
}

export function FilterChip({
  label,
  active = false,
  onPress,
  icon: Icon,
  chevron = false,
  count,
  tone = 'default',
}: FilterChipProps) {
  const { palette } = useTheme();

  const colors = (() => {
    if (active) {
      if (tone === 'danger') {
        return {
          bg: palette.dangerSoft,
          border: palette.dangerBorder,
          text: palette.danger,
        };
      }
      return {
        bg: palette.accentSoft,
        border: palette.accentBorder,
        text: palette.accent,
      };
    }
    if (tone === 'accent') {
      return {
        bg: palette.surfaceElevated,
        border: palette.borderStrong,
        text: palette.text,
      };
    }
    return {
      bg: palette.surfaceSoft,
      border: palette.border,
      text: palette.muted,
    };
  })();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      {Icon ? <Icon size={13} color={colors.text} /> : null}
      <Text numberOfLines={1} style={[styles.label, { color: colors.text }]}>
        {count !== undefined ? `${label} (${count})` : label}
      </Text>
      {chevron ? <ChevronDown size={13} color={colors.text} /> : null}
    </Pressable>
  );
}

export interface HorizontalChipBarProps {
  children: React.ReactNode;
  trailing?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * 单行横向可滚动胶囊栏 + 右侧固定入口（如「全部(25) ▾」抽屉按钮）
 * 用于彻底替代渠道页原本占满大半屏的多行蓝砖墙
 */
export function HorizontalChipBar({
  children,
  trailing,
  style,
}: HorizontalChipBarProps) {
  return (
    <View style={[styles.barRow, style]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scroll}
      >
        {children}
      </ScrollView>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 4,
  },
  trailing: {
    flexShrink: 0,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
});
