import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSite, useRoot } from '@/src/components/root-tools';
import { ScreenShell } from '@/src/components/screen-shell';
import {
  AppButton,
  FormField,
  SwitchRow,
  SectionCard,
  BottomSheetModal,
  AlertBanner,
  SearchBar,
} from '@/src/components/ui';
import { BodyText as Text } from '@/src/components/ui/body-text';
import {
  groupKey,
  listGroups,
  groupValues,
  changeGroup,
  type GroupEdit,
} from '@/src/services/group';
import { options } from '@/src/services/options';
import type { NewApiServerConfig as Site } from '@/src/types/newapi';
export default function Groups() {
  const s = useSite();
  return s ? <Page key={s.id} s={s} /> : null;
}
function Page({ s }: { s: Site }) {
  const root = useRoot(s),
    cache = useQueryClient(),
    [search, S] = useState(''),
    [edit, E] = useState<string | null>(null),
    [name, N] = useState(''),
    [ratio, R] = useState('1'),
    [top, T] = useState(''),
    [desc, D] = useState(''),
    [usable, U] = useState(false),
    [auto, A] = useState(false),
    [del, B] = useState(false);
  const list = useQuery({
      queryKey: groupKey(s.id),
      queryFn: () => listGroups(s),
    }),
    q = useQuery({
      queryKey: ['group-settings', s.id],
      enabled: root.data === true,
      queryFn: async () => groupValues(await options(s)),
    });
  const v = q.data;
  const names = [
    ...new Set([...(list.data ?? []), ...Object.keys(v?.GroupRatio ?? {})]),
  ];
  const w = useMutation({
    retry: false,
    mutationFn: (e: GroupEdit) => changeGroup(s, e),
    onSuccess: () => E(null),
    onSettled: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: groupKey(s.id) }),
        q.refetch(),
      ]);
    },
  });
  function open(n: string) {
    E(n);
    N(n);
    R(String(v?.GroupRatio[n] ?? 1));
    T(String(v?.TopupGroupRatio[n] ?? ''));
    D(v?.UserUsableGroups[n] ?? '');
    U(Object.prototype.hasOwnProperty.call(v?.UserUsableGroups ?? {}, n));
    A(v?.AutoGroups.includes(n) ?? false);
    B(false);
    w.reset();
  }
  function submit(remove = false) {
    if (!v) return;
    const e: GroupEdit = { name, create: edit === '', remove };
    if (!edit || Number(ratio) !== v.GroupRatio[name])
      e.ratio = ratio.trim() ? Number(ratio) : NaN;
    if (top !== String(v.TopupGroupRatio[name] ?? ''))
      e.topup = top.trim() ? Number(top) : null;
    if (
      usable !== Object.prototype.hasOwnProperty.call(v.UserUsableGroups, name)
    )
      e.usable = usable;
    if (usable && (desc !== (v.UserUsableGroups[name] ?? '') || e.usable))
      e.description = desc;
    if (auto !== v.AutoGroups.includes(name)) e.auto = auto;
    w.mutate(e);
  }
  return (
    <ScreenShell
      title="分组管理"
      subtitle={`总分组数 ${names.length} · 用户可选 ${v ? Object.keys(v.UserUsableGroups).length : '—'}`}
    >
      {root.data === false && <Text>只读：修改分组需要 Root 权限。</Text>}
      {!!v?.invalidKeys.length && (
        <AlertBanner
          message={`选项格式异常：${v.invalidKeys.join('、')}。已保留其他分组数据，保存前须修复。`}
        />
      )}
      {[root.error, list.error, q.error].map(
        (e, i) => e && <AlertBanner key={i} message={e.message} />,
      )}
      <SearchBar value={search} onChangeText={S} />
      {root.data && v && (
        <AppButton title="新增分组" onPress={() => open('')} />
      )}
      {names
        .filter((n) => n.includes(search))
        .map((n) => (
          <SectionCard
            key={n}
            title={n}
            meta={
              v
                ? `${v.UserUsableGroups[n] ?? '不可自选'} · 倍率 ${v.GroupRatio[n] ?? '—'}`
                : '只读'
            }
            onPress={root.data && v ? () => open(n) : undefined}
          />
        ))}
      <BottomSheetModal
        visible={edit !== null && root.data === true}
        title="分组设置"
        dismissible={!w.isPending}
        onClose={() => E(null)}
      >
        <FormField
          label="名称"
          value={name}
          onChangeText={N}
          editable={!edit}
        />
        <FormField label="分组倍率" value={ratio} onChangeText={R} />
        <FormField
          label="充值倍率（空表示不指定）"
          value={top}
          onChangeText={T}
        />
        <SwitchRow label="允许用户自选" value={usable} onValueChange={U} />
        {usable && <FormField label="自选描述" value={desc} onChangeText={D} />}
        <SwitchRow label="自动分组" value={auto} onValueChange={A} />
        <AppButton
          title="保存变更"
          disabled={w.isPending}
          onPress={() => submit()}
        />
        {edit && edit !== 'default' && (
          <AppButton
            variant="danger"
            title={del ? '确认删除分组' : '删除分组'}
            disabled={w.isPending}
            onPress={() => (del ? submit(true) : B(true))}
          />
        )}
        {w.error && <AlertBanner message={w.error.message} />}
      </BottomSheetModal>
    </ScreenShell>
  );
}
