import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/src/theme/theme-store';
import { radii } from '@/src/theme/tokens';

export type AlertTone = 'danger' | 'warning' | 'success' | 'info';

export interface AlertBannerProps {
  message: string;
  tone?: AlertTone;
  onDismiss?: () => void;
}

export function AlertBanner({
  message,
  tone = 'danger',
  onDismiss,
}: AlertBannerProps) {
  const { palette } = useTheme();

  const styleMap = {
    danger: {
      bg: palette.dangerSoft,
      border: palette.dangerBorder,
      color: palette.danger,
      Icon: AlertCircle,
    },
    warning: {
      bg: palette.warningSoft,
      border: palette.warningBorder,
      color: palette.warning,
      Icon: AlertCircle,
    },
    success: {
      bg: palette.successSoft,
      border: palette.successBorder,
      color: palette.success,
      Icon: CheckCircle2,
    },
    info: {
      bg: palette.infoSoft,
      border: palette.infoBorder,
      color: palette.info,
      Icon: Info,
    },
  }[tone];

  const IconComponent = styleMap.Icon;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        {
          backgroundColor: styleMap.bg,
          borderColor: styleMap.border,
        },
      ]}
    >
      <IconComponent size={15} color={styleMap.color} style={styles.icon} />
      <Text style={[styles.text, { color: styleMap.color }]}>{message}</Text>
      {onDismiss ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="关闭提示"
          hitSlop={8}
          onPress={onDismiss}
        >
          <X size={15} color={styleMap.color} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  icon: {
    marginTop: 1,
  },
  text: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
});
