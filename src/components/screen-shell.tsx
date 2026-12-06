import { StatusBar } from 'expo-status-bar';
import type { PropsWithChildren, ReactNode } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme } from '@/src/theme/theme-store';

export type ScreenShellV2Props = PropsWithChildren<{
  title: string;
  subtitle?: string;
  titleAside?: ReactNode;
  right?: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void | Promise<void>;
  safeAreaEdges?: Edge[];
}>;

/**
 * 紧凑型页头壳子：
 * 彻底移除旧版笨重的白色圆角大卡片页头，释放首屏空间并自动跟随黑金/浅色双主题
 */
export function ScreenShell({
  title,
  subtitle,
  titleAside,
  right,
  children,
  scroll = true,
  refreshing = false,
  onRefresh,
  safeAreaEdges = ['top'],
}: ScreenShellV2Props) {
  const { palette } = useTheme();

  const header = (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        <View style={styles.titleRow}>
          <Text
            numberOfLines={1}
            style={[styles.title, { color: palette.text }]}
          >
            {title}
          </Text>
          {titleAside}
        </View>
        {subtitle ? (
          <Text
            numberOfLines={1}
            style={[styles.subtitle, { color: palette.muted }]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  );

  if (!scroll) {
    return (
      <SafeAreaView
        edges={safeAreaEdges}
        style={[styles.safe, { backgroundColor: palette.page }]}
      >
        <StatusBar style={palette.isDark ? 'light' : 'dark'} />
        <View style={[styles.nonScrollBody, styles.horizontalPad]}>
          {header}
          <View style={styles.nonScrollContent}>{children}</View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={safeAreaEdges}
      style={[styles.safe, { backgroundColor: palette.page }]}
    >
      <StatusBar style={palette.isDark ? 'light' : 'dark'} />
      <ScrollView
        style={styles.safe}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, styles.horizontalPad]}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={palette.accent}
              colors={[palette.accent]}
            />
          ) : undefined
        }
      >
        {header}
        <View style={styles.bodyGap}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  horizontalPad: {
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 10,
    paddingBottom: 12,
  },
  headerLeft: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scrollContent: {
    paddingBottom: 96,
  },
  bodyGap: {
    gap: 12,
  },
  nonScrollBody: {
    flex: 1,
  },
  nonScrollContent: {
    flex: 1,
    gap: 10,
  },
});
