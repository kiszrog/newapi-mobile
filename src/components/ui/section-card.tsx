import { ChevronRight } from 'lucide-react-native';
import type { PropsWithChildren, ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/src/theme/theme-store';
import { radii } from '@/src/theme/tokens';
import { StatusBadge, type BadgeTone } from './status-badge';

export type SectionCardProps = PropsWithChildren<{
  title?: string;
  meta?: string;
  badge?: string;
  badgeTone?: BadgeTone;
  accentTone?: BadgeTone | 'none';
  right?: ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
  style?: StyleProp<ViewStyle>;
}>;

export function SectionCard({
  title,
  meta,
  badge,
  badgeTone = 'muted',
  accentTone = 'none',
  right,
  onPress,
  showChevron = false,
  children,
  style,
}: SectionCardProps) {
  const { palette } = useTheme();

  const accentColor = (() => {
    switch (accentTone) {
      case 'accent':
        return palette.accent;
      case 'success':
        return palette.success;
      case 'warning':
        return palette.warning;
      case 'danger':
        return palette.danger;
      case 'info':
        return palette.info;
      case 'muted':
        return palette.faint;
      case 'none':
      default:
        return undefined;
    }
  })();

  const body = (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          ...(accentColor
            ? { borderLeftWidth: 3, borderLeftColor: accentColor }
            : {}),
        },
        style,
      ]}
    >
      {title || badge || right || showChevron ? (
        <View style={styles.header}>
          <View style={styles.headerMain}>
            {title ? (
              <Text
                numberOfLines={1}
                style={[styles.title, { color: palette.text }]}
              >
                {title}
              </Text>
            ) : null}
            {meta ? (
              <Text
                numberOfLines={1}
                style={[styles.meta, { color: palette.muted }]}
              >
                {meta}
              </Text>
            ) : null}
          </View>
          <View style={styles.headerRight}>
            {badge ? <StatusBadge label={badge} tone={badgeTone} /> : null}
            {right}
            {showChevron ? (
              <ChevronRight size={16} color={palette.faint} />
            ) : null}
          </View>
        </View>
      ) : null}
      {children ? (
        <View style={title ? styles.contentSpaced : styles.content}>
          {children}
        </View>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => ({ opacity: pressed ? 0.84 : 1 })}
      >
        {body}
      </Pressable>
    );
  }

  return body;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerMain: {
    flex: 1,
    gap: 3,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  meta: {
    fontSize: 12,
  },
  content: {
    gap: 8,
  },
  contentSpaced: {
    marginTop: 10,
    gap: 8,
  },
});
