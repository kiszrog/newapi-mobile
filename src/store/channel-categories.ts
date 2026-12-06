import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { proxy } from 'valtio';

/**
 * 纯本地渠道自定义分类存储（按站点 ID 隔离，绝不向 New API 服务端发写请求）
 * 未归类渠道自动落入「未分类」（categoryId = null / ''）
 */
const STORAGE_KEY = 'baiyangapi_channel_categories_v1';

export interface LocalChannelCategory {
  id: string;
  name: string;
  createdAt: number;
}

export interface SiteCategoryData {
  categories: LocalChannelCategory[];
  /** channelId (stringified number) -> categoryId */
  assignments: Record<string, string>;
}

type StoreShape = Record<string, SiteCategoryData>;

export const UNCLASSIFIED_ID = '__unclassified__';

export const channelCategoryState = proxy<{
  bySite: StoreShape;
  hydrated: boolean;
}>({
  bySite: {},
  hydrated: false,
});

function ensureSite(siteId: string): SiteCategoryData {
  if (!channelCategoryState.bySite[siteId]) {
    channelCategoryState.bySite[siteId] = { categories: [], assignments: {} };
  }
  return channelCategoryState.bySite[siteId];
}

async function persist() {
  const payload = JSON.stringify(channelCategoryState.bySite);
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, payload);
      }
    } else {
      await SecureStore.setItemAsync(STORAGE_KEY, payload);
    }
  } catch {
    // 忽略存储配额或环境异常，内存态仍可用
  }
}

export async function hydrateChannelCategories() {
  try {
    let raw: string | null = null;
    if (Platform.OS === 'web') {
      raw =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem(STORAGE_KEY)
          : null;
    } else {
      raw = await SecureStore.getItemAsync(STORAGE_KEY);
    }
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        channelCategoryState.bySite = parsed as StoreShape;
      }
    }
  } catch {
    // 损坏数据忽略
  } finally {
    channelCategoryState.hydrated = true;
  }
}

export async function addLocalCategory(
  siteId: string,
  rawName: string,
): Promise<LocalChannelCategory> {
  const name = rawName.trim();
  if (!name) throw new Error('分类名称不能为空');
  const site = ensureSite(siteId);
  if (
    site.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())
  ) {
    throw new Error('已存在同名本地分类');
  }
  const created: LocalChannelCategory = {
    id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    createdAt: Date.now(),
  };
  site.categories.push(created);
  await persist();
  return created;
}

export async function renameLocalCategory(
  siteId: string,
  categoryId: string,
  rawName: string,
) {
  const name = rawName.trim();
  if (!name) throw new Error('分类名称不能为空');
  const site = ensureSite(siteId);
  const target = site.categories.find((c) => c.id === categoryId);
  if (!target) throw new Error('分类不存在');
  if (
    site.categories.some(
      (c) => c.id !== categoryId && c.name.toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new Error('已存在同名本地分类');
  }
  target.name = name;
  await persist();
}

export async function deleteLocalCategory(siteId: string, categoryId: string) {
  const site = ensureSite(siteId);
  site.categories = site.categories.filter((c) => c.id !== categoryId);
  // 被删分类下的渠道自动回到「未分类」
  for (const [channelId, assignedId] of Object.entries(site.assignments)) {
    if (assignedId === categoryId) {
      delete site.assignments[channelId];
    }
  }
  await persist();
}

export async function assignChannelCategory(
  siteId: string,
  channelId: number,
  categoryId: string | null,
) {
  const site = ensureSite(siteId);
  const key = String(channelId);
  if (!categoryId || categoryId === UNCLASSIFIED_ID) {
    delete site.assignments[key];
  } else {
    if (!site.categories.some((c) => c.id === categoryId)) {
      throw new Error('目标本地分类不存在');
    }
    site.assignments[key] = categoryId;
  }
  await persist();
}

export async function pruneDeletedChannel(siteId: string, channelId: number) {
  const site = channelCategoryState.bySite[siteId];
  if (!site) return;
  const key = String(channelId);
  if (key in site.assignments) {
    delete site.assignments[key];
    await persist();
  }
}

export function getChannelCategoryId(
  siteData: SiteCategoryData | undefined,
  channelId: number,
): string {
  const assigned = siteData?.assignments?.[String(channelId)];
  if (!assigned) return UNCLASSIFIED_ID;
  const exists = siteData?.categories.some((c) => c.id === assigned);
  return exists ? assigned : UNCLASSIFIED_ID;
}

export function exportSiteCategoriesJson(siteId: string): string {
  const data = channelCategoryState.bySite[siteId] ?? {
    categories: [],
    assignments: {},
  };
  return JSON.stringify(data, null, 2);
}

export async function importSiteCategoriesJson(
  siteId: string,
  rawJson: string,
) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('JSON 格式无效');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('数据结构必须是对象');
  }
  const obj = parsed as Partial<SiteCategoryData>;
  if (!Array.isArray(obj.categories)) {
    throw new Error('缺少 categories 数组');
  }
  const validCategories: LocalChannelCategory[] = obj.categories
    .filter((c): c is LocalChannelCategory =>
      Boolean(
        c &&
          typeof c.id === 'string' &&
          typeof c.name === 'string' &&
          c.name.trim(),
      ),
    )
    .map((c) => ({
      id: c.id,
      name: c.name.trim(),
      createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
    }));
  const validIds = new Set(validCategories.map((c) => c.id));
  const validAssignments: Record<string, string> = {};
  if (
    obj.assignments &&
    typeof obj.assignments === 'object' &&
    !Array.isArray(obj.assignments)
  ) {
    for (const [k, v] of Object.entries(obj.assignments)) {
      if (typeof v === 'string' && validIds.has(v)) {
        validAssignments[k] = v;
      }
    }
  }
  channelCategoryState.bySite[siteId] = {
    categories: validCategories,
    assignments: validAssignments,
  };
  await persist();
}
