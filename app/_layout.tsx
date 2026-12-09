import { hydrateBalances } from '@/src/store/channel-balance-cache';
import '@/src/global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { queryClient } from '@/src/lib/query-client';
import { markPerformance } from '@/src/lib/performance';
import { adminConfigState, hydrateAdminConfig } from '@/src/store/admin-config';
import {
  useTheme,
  hydrateThemeMode,
  themeState,
} from '@/src/theme/theme-store';
import { hydrateChannelCategories } from '@/src/store/channel-categories';

const { useSnapshot } = require('valtio/react');

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

export default function RootLayout() {
  const { palette: colors } = useTheme();
  const theme = useSnapshot(themeState);
  const config = useSnapshot(adminConfigState);

  useEffect(() => {
    Promise.all([
      hydrateBalances(),
      hydrateThemeMode(),
      hydrateChannelCategories(),
      hydrateAdminConfig(),
    ])
      .then(() => markPerformance('config_hydrated'))
      .catch(() => undefined);
  }, []);

  const isReady = config.hydrated && theme.hydrated;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        {!isReady ? (
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.page,
            }}
          >
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : (
          <Stack
            initialRouteName="(tabs)"
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.page },
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="login" />
            <Stack.Screen
              name="users/[id]"
              options={{
                animation: 'slide_from_right',
                presentation: 'card',
                headerShown: true,
                title: '用户详情',
                headerBackTitle: '返回',
                headerTintColor: colors.text,
                headerStyle: { backgroundColor: colors.page },
                headerShadowVisible: false,
              }}
            />
          </Stack>
        )}
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
