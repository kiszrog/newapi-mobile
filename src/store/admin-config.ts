import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { proxy } from 'valtio';
import { queryClient } from '../lib/query-client';
import type { NewApiServerConfig } from '../types/newapi';
const key = 'newapi_sites_v1';
type Sites = { accounts: NewApiServerConfig[]; activeAccountId: string };
export const adminConfigState = proxy({
  accounts: [] as NewApiServerConfig[],
  activeAccountId: '',
  hydrated: false,
  baseUrl: '',
  adminApiKey: '',
}); // Legacy clients never receive New API credentials.
export const hasAuthenticatedAdminSession = (s: { activeAccountId: string }) =>
  Boolean(s.activeAccountId);
export async function hydrateAdminConfig() {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined')
        for (const k of [
          'sub2api_admin_api_key',
          'sub2api_accounts',
          'sub2api_base_url',
          'sub2api_active_account_id',
        ])
          localStorage.removeItem(k);
      return;
    }
    const raw = await SecureStore.getItemAsync(key);
    if (raw) {
      const v: Sites = JSON.parse(raw);
      if (Array.isArray(v.accounts)) {
        adminConfigState.accounts = v.accounts;
        adminConfigState.activeAccountId = v.accounts.some(
          (s) => s.id === v.activeAccountId,
        )
          ? v.activeAccountId
          : '';
      }
    }
  } finally {
    adminConfigState.hydrated = true;
  }
}
let pending = Promise.resolve();
function update(change: (state: Sites) => Sites) {
  const work = pending.then(async () => {
    const next = change(adminConfigState);
    if (Platform.OS !== 'web')
      await SecureStore.setItemAsync(key, JSON.stringify(next));
    queryClient.clear();
    adminConfigState.accounts = next.accounts;
    adminConfigState.activeAccountId = next.activeAccountId;
  });
  pending = work.catch(() => {});
  return work;
}
export const saveSite = (s: NewApiServerConfig) =>
  update((v) => ({
    accounts: [...v.accounts.filter((x) => x.id !== s.id), s],
    activeAccountId: s.id,
  }));
export const switchSite = (id: string) =>
  update((v) => ({
    accounts: [...v.accounts],
    activeAccountId: v.accounts.some((x) => x.id === id)
      ? id
      : v.activeAccountId,
  }));
export const removeSite = (id: string) =>
  update((v) => {
    const accounts = v.accounts.filter((x) => x.id !== id);
    return {
      accounts,
      activeAccountId:
        v.activeAccountId === id ? (accounts[0]?.id ?? '') : v.activeAccountId,
    };
  });
