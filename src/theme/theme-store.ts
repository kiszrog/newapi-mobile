import * as SecureStore from 'expo-secure-store';
import { Platform, useColorScheme } from 'react-native';
import { proxy, useSnapshot } from 'valtio';

import {
  darkPalette,
  lightPalette,
  type ResolvedTheme,
  type ThemeMode,
  type ThemePalette,
} from './tokens';

const THEME_STORAGE_KEY = 'baiyangapi_theme_mode_v1';

export const themeState = proxy<{
  mode: ThemeMode;
  hydrated: boolean;
}>({
  mode: 'dark', // 默认黑金深色主题，对齐 主站
  hydrated: false,
});

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'light' || value === 'system';
}

export async function hydrateThemeMode() {
  try {
    let raw: string | null = null;
    if (Platform.OS === 'web') {
      raw =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem(THEME_STORAGE_KEY)
          : null;
    } else {
      raw = await SecureStore.getItemAsync(THEME_STORAGE_KEY);
    }
    if (isThemeMode(raw)) {
      themeState.mode = raw;
    }
  } catch {
    // 忽略存储读取异常，回退默认 dark
  } finally {
    themeState.hydrated = true;
  }
}

export async function setThemeMode(mode: ThemeMode) {
  themeState.mode = mode;
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(THEME_STORAGE_KEY, mode);
      }
    } else {
      await SecureStore.setItemAsync(THEME_STORAGE_KEY, mode);
    }
  } catch {
    // 忽略持久化失败，内存态仍生效
  }
}

export function useTheme(): {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  palette: ThemePalette;
  setMode: (mode: ThemeMode) => Promise<void>;
} {
  const snap = useSnapshot(themeState);
  const systemScheme = useColorScheme();
  const resolved: ResolvedTheme =
    snap.mode === 'system'
      ? systemScheme === 'light'
        ? 'light'
        : 'dark'
      : snap.mode;
  const palette = resolved === 'dark' ? darkPalette : lightPalette;

  return {
    mode: snap.mode,
    resolved,
    palette,
    setMode: setThemeMode,
  };
}
