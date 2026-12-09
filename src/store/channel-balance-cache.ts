import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { proxy } from 'valtio';
import type { WalletPreference } from '../services/channel';
type Row = {
  baseUrlSnapshot: string;
  preferredProvider: WalletPreference;
  kind?: 'wallet' | 'builtin';
  provider?: string;
  displayText?: string;
  updatedAt?: number;
  note?: string;
};
export const balances = proxy<{ rows: Record<string, Row> }>({ rows: {} });
const storage = 'baiyang_wallet_displays_v1';
const key = (s: string, id: number) => JSON.stringify([s, id]);
function snapshot(url?: string) {
  if (!url) return '';
  try {
    const u = new URL(url);
    if (u.username || u.password || u.search || u.hash) return null;
    return u.origin + u.pathname;
  } catch {
    return null;
  }
}
export function cached(
  rows: Record<string, Row>,
  s: string,
  id: number,
  url?: string,
) {
  const r = rows[key(s, id)];
  return r && r.baseUrlSnapshot === snapshot(url) ? r : undefined;
}
export async function hydrateBalances() {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof localStorage === 'undefined'
          ? null
          : localStorage.getItem(storage)
        : await SecureStore.getItemAsync(storage);
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object' && !Array.isArray(obj))
        balances.rows = obj;
    }
  } catch {
    /* unavailable display cache */
  }
}
let queue = Promise.resolve();
function write(
  s: string,
  id: number,
  url: string | undefined,
  patch: Partial<Row>,
) {
  const base = snapshot(url);
  if (base === null) return;
  balances.rows[key(s, id)] = {
    preferredProvider: 'auto',
    ...cached(balances.rows, s, id, url),
    baseUrlSnapshot: base,
    ...patch,
  };
  const text = JSON.stringify(balances.rows);
  queue = queue
    .then(async () => {
      if (Platform.OS === 'web') localStorage.setItem(storage, text);
      else await SecureStore.setItemAsync(storage, text);
    })
    .catch(() => {});
}
export const prefer = (
  s: string,
  id: number,
  url: string | undefined,
  p: WalletPreference,
) => write(s, id, url, { preferredProvider: p });
export function remember(
  s: string,
  id: number,
  url: string | undefined,
  result: {
    kind: 'wallet' | 'builtin';
    provider: string;
    text: string;
    updatedAt: number;
    note: string;
  },
) {
  write(s, id, url, {
    kind: result.kind,
    provider: result.provider,
    displayText: result.text,
    updatedAt: result.updatedAt,
    note: result.note,
  });
}
