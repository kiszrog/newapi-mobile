import { newApiRequest } from '../lib/newApiClient';
import { options, putOption } from './options';
import type { NewApiServerConfig as Site } from '../types/newapi';
export const kinds = [
  'default',
  'ongoing',
  'success',
  'warning',
  'error',
] as const;
export type Announcement = {
  id: number;
  content: string;
  publishDate: string;
  type: (typeof kinds)[number];
  extra?: string;
};
export async function publicNotices(s: Site) {
  const [notice, status] = await Promise.all([
    newApiRequest<string>(s, '/api/notice', { skipAuth: true }),
    newApiRequest<{
      announcements?: Announcement[];
      announcements_enabled: boolean;
    }>(s, '/api/status', { skipAuth: true }),
  ]);
  return {
    system: notice,
    items: status.announcements ?? [],
    enabled: status.announcements_enabled,
  };
}
export async function adminNotices(s: Site) {
  const m = await options(s);
  const raw = m.get('console_setting.announcements')?.trim();
  const items: Announcement[] = !raw || raw === 'null' ? [] : JSON.parse(raw);
  if (!Array.isArray(items)) throw Error('公告列表格式异常');
  return {
    items,
    enabled: m.get('console_setting.announcements_enabled') === 'true',
    system: m.get('Notice') ?? '',
  };
}
export async function saveNotices(
  s: Site,
  base: Awaited<ReturnType<typeof adminNotices>>,
  draft: typeof base,
) {
  const fresh = await adminNotices(s);
  for (const a of draft.items)
    if (
      !a.content.trim() ||
      a.content.length > 500 ||
      (a.extra?.length ?? 0) > 100 ||
      !kinds.includes(a.type) ||
      !Number.isFinite(Date.parse(a.publishDate))
    )
      throw Error('请核对正文、日期、类型和备注长度');
  for (const [field, key] of [
    ['items', 'console_setting.announcements'],
    ['enabled', 'console_setting.announcements_enabled'],
    ['system', 'Notice'],
  ] as const) {
    if (JSON.stringify(base[field]) === JSON.stringify(draft[field])) continue;
    if (JSON.stringify(base[field]) !== JSON.stringify(fresh[field]))
      throw Error('公告已变更，请刷新后编辑');
    await putOption(
      s,
      key,
      field === 'items' ? JSON.stringify(draft.items) : String(draft[field]),
    );
  }
}
export function noticeBadge(t: Announcement['type']) {
  return (
    (
      {
        default: { label: '常规', tone: 'muted' },
        ongoing: { label: '进行中', tone: 'info' },
        success: { label: '成功', tone: 'success' },
        warning: { label: '警告', tone: 'warning' },
        error: { label: '异常', tone: 'danger' },
      } as const
    )[t] ?? { label: '未知', tone: 'muted' }
  );
}
