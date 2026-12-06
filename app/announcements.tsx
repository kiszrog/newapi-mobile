import { noticeBadge } from '../src/services/notice';
import { formatDisplayTime } from '../src/lib/formatters';
import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useSite, useRoot, MarkdownPreview } from '@/src/components/root-tools';
import { ScreenShell } from '@/src/components/screen-shell';
import {
  AppButton,
  FormField,
  SwitchRow,
  SectionCard,
  BottomSheetModal,
  AlertBanner,
  SegmentedControl,
} from '@/src/components/ui';
import { BodyText as Text } from '@/src/components/ui/body-text';
import {
  publicNotices,
  adminNotices,
  saveNotices,
  kinds,
  type Announcement,
} from '@/src/services/notice';
import type { NewApiServerConfig as Site } from '@/src/types/newapi';
export default function Notices() {
  const s = useSite();
  return s ? <Page key={s.id} s={s} /> : null;
}
function Page({ s }: { s: Site }) {
  const root = useRoot(s);
  const q = useQuery({
    queryKey: ['notices', s.id, root.data],
    enabled: root.isSuccess,
    queryFn: () => (root.data ? adminNotices(s) : publicNotices(s)),
  });
  return (
    <ScreenShell title="公告中心" subtitle={s.name}>
      {root.data === false && <Text>只读：只有 Root 可以发布公告。</Text>}
      {(q.error || root.error) && (
        <AlertBanner message={(q.error || root.error)!.message} />
      )}
      {q.data && (
        <Editor
          key={`${s.id}:${root.data}:${q.dataUpdatedAt}`}
          s={s}
          base={q.data}
          root={root.data === true}
          refresh={() => q.refetch()}
        />
      )}
    </ScreenShell>
  );
}
function Editor({
  s,
  base,
  root,
  refresh,
}: {
  s: Site;
  base: Awaited<ReturnType<typeof adminNotices>>;
  root: boolean;
  refresh: () => unknown;
}) {
  const [draft, D] = useState(base),
    [entry, E] = useState<Announcement | null>(null),
    [msg, M] = useState('');
  const w = useMutation({
    retry: false,
    mutationFn: () => saveNotices(s, base, draft),
    onSuccess: () => {
      refresh();
    },
  });
  function add() {
    E({
      id: Math.max(0, ...draft.items.map((i) => i.id)) + 1,
      type: 'default',
      extra: '',
      content: '',
      publishDate: new Date().toISOString(),
    });
  }
  return (
    <>
      <SectionCard title="控制台公告">
        {root ? (
          <SwitchRow
            label="启用控制台公告"
            value={draft.enabled}
            onValueChange={(enabled) => D({ ...draft, enabled })}
          />
        ) : (
          <Text>{draft.enabled ? '已启用' : '已关闭'}</Text>
        )}
        {draft.items.map((a) => (
          <SectionCard
            key={a.id}
            badge={noticeBadge(a.type).label}
            badgeTone={noticeBadge(a.type).tone}
            meta={formatDisplayTime(a.publishDate)}
            onPress={
              root
                ? () => {
                    M('');
                    E({ ...a });
                  }
                : undefined
            }
          >
            <MarkdownPreview value={a.content} />
            <Text>{a.extra}</Text>
          </SectionCard>
        ))}
        {root && <AppButton title="新增公告" onPress={add} />}
      </SectionCard>
      <SectionCard title="全站系统公告">
        {root && (
          <FormField
            label="Markdown（清空即停止发布）"
            multiline
            value={draft.system}
            onChangeText={(system) => D({ ...draft, system })}
          />
        )}
        <MarkdownPreview value={draft.system} />
      </SectionCard>
      {root && (
        <AppButton
          title="保存并发布变更"
          disabled={w.isPending}
          onPress={() => w.mutate()}
        />
      )}
      {w.error && <AlertBanner message={w.error.message} />}
      <BottomSheetModal
        visible={!!entry && root}
        title="控制台公告草稿"
        onClose={() => E(null)}
      >
        {entry && (
          <>
            <AppButton
              title="填入维护模板"
              onPress={() =>
                E({
                  ...entry,
                  type: 'warning',
                  content: '**维护提醒**\n- 预计影响：\n- 恢复时间：',
                })
              }
            />
            <SegmentedControl
              options={kinds.map((value) => ({
                value,
                label: noticeBadge(value).label,
              }))}
              value={entry.type}
              onChange={(type) => E({ ...entry, type })}
            />
            <FormField
              label="正文（最多500字）"
              multiline
              value={entry.content}
              onChangeText={(content) => E({ ...entry, content })}
            />
            <MarkdownPreview value={entry.content} />
            <FormField
              label="发布日期（ISO 时间）"
              value={entry.publishDate}
              onChangeText={(publishDate) => E({ ...entry, publishDate })}
            />
            <FormField
              label="备注（最多100字）"
              value={entry.extra ?? ''}
              onChangeText={(extra) => E({ ...entry, extra })}
            />
            <AppButton
              title="加入待发布列表"
              onPress={() => {
                if (
                  !entry.content.trim() ||
                  entry.content.length > 500 ||
                  (entry.extra?.length ?? 0) > 100 ||
                  !Number.isFinite(Date.parse(entry.publishDate))
                ) {
                  M('请核对日期和文字长度');
                  return;
                }
                D({
                  ...draft,
                  items: draft.items.some((a) => a.id === entry.id)
                    ? draft.items.map((a) => (a.id === entry.id ? entry : a))
                    : [...draft.items, entry],
                });
                E(null);
              }}
            />
            <AppButton
              title="从草稿列表移除"
              variant="danger"
              onPress={() => {
                D({
                  ...draft,
                  items: draft.items.filter((a) => a.id !== entry.id),
                });
                E(null);
              }}
            />
            {msg && <AlertBanner message={msg} />}
          </>
        )}
      </BottomSheetModal>
    </>
  );
}
