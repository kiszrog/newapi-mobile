import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/src/theme/theme-store';
import { radii } from '@/src/theme/tokens';

export interface EmptyStateProps {
  title: string;
  description?: string;
  loading?: boolean;
  icon?: LucideIcon;
}

export function EmptyState({
  title,
  description,
  loading = false,
  icon: Icon,
}: EmptyStateProps) {
  const { palette } = useTheme();

  return (
    <View
      style={[
        styles.box,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.accent} />
      ) : Icon ? (
        <Icon size={22} color={palette.muted} />
      ) : null}
      <Text style={[styles.title, { color: palette.textSoft }]}>{title}</Text>
      {description ? (
        <Text style={[styles.desc, { color: palette.muted }]}>
          {description}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingVertical: 28,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
  },
  desc: {
    fontSize: 12,
    textAlign: 'center',
  },
});
