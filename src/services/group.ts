import { newApiRequest } from '../lib/newApiClient';
import type { NewApiServerConfig } from '../types/newapi';
export const groupKey = (serverId: string) => ['groups', serverId] as const;
export async function listGroups(s: NewApiServerConfig) {
  const raw = await newApiRequest<unknown>(s, '/api/group/');
  if (!Array.isArray(raw) || raw.some((x) => typeof x !== 'string'))
    throw Error('分组响应格式异常');
  return [...new Set<string>(raw)];
}
import { options, putOption } from './options';
export interface GroupEdit {
  name: string;
  ratio?: number;
  topup?: number | null;
  description?: string;
  usable?: boolean;
  auto?: boolean;
  remove?: boolean;
  create?: boolean;
}
export function groupValues(o: Map<string, string>, strict = false) {
  const invalidKeys: string[] = [];
  function read(k: string) {
    const fallback = k === 'AutoGroups' ? [] : {};
    const raw = o.get(k)?.trim();
    if (!raw || raw === 'null') return fallback;
    try {
      const v = JSON.parse(raw);
      if (
        k === 'AutoGroups'
          ? Array.isArray(v) && v.every((x) => typeof x === 'string')
          : v && typeof v === 'object' && !Array.isArray(v)
      )
        return v;
    } catch {
      /* handled below */
    }
    invalidKeys.push(k);
    if (strict) throw Error(`选项 ${k} 格式异常，未修改`);
    return fallback;
  }
  function map<T>(k: string): Record<string, T> {
    return Object.assign(Object.create(null), read(k));
  }
  const auto = read('AutoGroups');
  return {
    invalidKeys,
    GroupRatio: map<number>('GroupRatio'),
    TopupGroupRatio: map<number>('TopupGroupRatio'),
    UserUsableGroups: map<string>('UserUsableGroups'),
    AutoGroups: auto as string[],
  };
}
export async function changeGroup(s: NewApiServerConfig, e: GroupEdit) {
  const o = await options(s),
    v = groupValues(o, true),
    n = e.name.trim();
  if (
    !n ||
    ['constructor', 'prototype', '__proto__'].includes(n) ||
    (n === 'default' && e.remove)
  )
    throw Error('无效分组操作');
  if (
    e.create
      ? Object.prototype.hasOwnProperty.call(v.GroupRatio, n)
      : !Object.prototype.hasOwnProperty.call(v.GroupRatio, n)
  )
    throw Error('分组已改变，请刷新');
  for (const x of [e.ratio, e.topup])
    if (x != null && (!Number.isFinite(x) || x < 0)) throw Error('倍率无效');
  const before = JSON.stringify(v);
  if (e.remove) {
    delete v.GroupRatio[n];
    delete v.TopupGroupRatio[n];
    delete v.UserUsableGroups[n];
    v.AutoGroups = v.AutoGroups.filter((x) => x !== n);
  } else {
    if (e.ratio !== undefined) v.GroupRatio[n] = e.ratio;
    if (e.topup === null) delete v.TopupGroupRatio[n];
    else if (e.topup !== undefined) v.TopupGroupRatio[n] = e.topup;
    if (e.usable === false) delete v.UserUsableGroups[n];
    else if (
      e.usable === true ||
      (e.description !== undefined &&
        Object.prototype.hasOwnProperty.call(v.UserUsableGroups, n))
    )
      v.UserUsableGroups[n] = e.description ?? v.UserUsableGroups[n] ?? n;
    if (e.auto === false) v.AutoGroups = v.AutoGroups.filter((x) => x !== n);
    else if (e.auto && !v.AutoGroups.includes(n)) v.AutoGroups.push(n);
  }
  const old = JSON.parse(before);
  for (const k of [
    'GroupRatio',
    'TopupGroupRatio',
    'UserUsableGroups',
    'AutoGroups',
  ] as const) {
    const serialized = JSON.stringify(v[k]);
    if (serialized !== JSON.stringify(old[k]))
      await putOption(s, k, serialized);
  }
}
