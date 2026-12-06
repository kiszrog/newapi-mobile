import type { LucideIcon } from 'lucide-react-native';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/src/theme/theme-store';
import { radii } from '@/src/theme/tokens';

export type AppButtonVariant =
  | 'primary'
  | 'secondary'
  | 'warning'
  | 'danger'
  | 'ghost';
export type AppButtonSize = 'sm' | 'md' | 'lg';

export interface AppButtonProps {
  title: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  disabled?: boolean;
  loading?: boolean;
  icon?: LucideIcon;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function AppButton({
  title,
  onPress,
  variant = 'secondary',
  size = 'md',
  disabled = false,
  loading = false,
  icon: Icon,
  fullWidth = false,
  style,
  accessibilityLabel,
}: AppButtonProps) {
  const { palette } = useTheme();
  const isDisabled = disabled || loading;

  const variantStyle = (() => {
    switch (variant) {
      case 'primary':
        return {
          bg: palette.accent,
          border: palette.accent,
          text: palette.accentText,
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
      case 'ghost':
        return {
          bg: 'transparent',
          border: 'transparent',
          text: palette.textSoft,
        };
      case 'secondary':
      default:
        return {
          bg: palette.surfaceSoft,
          border: palette.border,
          text: palette.text,
        };
    }
  })();

  const sizeStyle = (() => {
    switch (size) {
      case 'sm':
        return {
          paddingVertical: 7,
          paddingHorizontal: 11,
          fontSize: 12,
          iconSize: 13,
          radius: radii.sm,
        };
      case 'lg':
        return {
          paddingVertical: 13,
          paddingHorizontal: 18,
          fontSize: 15,
          iconSize: 16,
          radius: radii.md,
        };
      case 'md':
      default:
        return {
          paddingVertical: 10,
          paddingHorizontal: 14,
          fontSize: 13,
          iconSize: 15,
          radius: radii.sm,
        };
    }
  })();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: variantStyle.bg,
          borderColor: variantStyle.border,
          borderRadius: sizeStyle.radius,
          paddingVertical: sizeStyle.paddingVertical,
          paddingHorizontal: sizeStyle.paddingHorizontal,
          opacity: isDisabled ? 0.45 : pressed ? 0.8 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={variantStyle.text} />
      ) : Icon ? (
        <Icon size={sizeStyle.iconSize} color={variantStyle.text} />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          {
            color: variantStyle.text,
            fontSize: sizeStyle.fontSize,
          },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
  },
  fullWidth: {
    width: '100%',
  },
  label: {
    fontWeight: '600',
  },
});
