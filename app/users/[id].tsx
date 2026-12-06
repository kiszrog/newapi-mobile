import { AppButton, FormField, BottomSheetModal } from '@/src/components/ui';
import { BodyText as Text } from '@/src/components/ui/body-text';
import { useState } from 'react';

import { useLocalSearchParams } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnapshot } from 'valtio';
import { adminConfigState } from '../../src/store/admin-config';
import { ScreenShell } from '../../src/components/screen-shell';
import {
  getUser,
  manageUser,
  preview,
  adjustQuota,
  userKey,
  type Mode,
} from '../../src/services/user';
import { writePolicy } from '../../src/services/asset-page';
import { formatQuota } from '../../src/lib/quota';
import type { NewApiServerConfig } from '../../src/types/newapi';
export default function UserDetail() {
  const { id, siteId } = useLocalSearchParams<{
    id: string;
    siteId?: string;
  }>();
  const st = useSnapshot(adminConfigState);
  const s = st.accounts.find((a) => a.id === st.activeAccountId);
  return s && (!siteId || s.id === siteId) && /^[1-9]\d*$/.test(id) ? (
    <Detail key={`${s.id}:${id}`} s={s} id={Number(id)} />
  ) : (
    <Text>用户或站点无效，请返回列表。</Text>
  );
}
function Detail({ s, id }: { s: NewApiServerConfig; id: number }) {
  const cache = useQueryClient();
  const [mode, modeSet] = useState<Mode>('add'),
    [usd, amount] = useState(''),
    [confirm, C] = useState<'enable' | 'disable' | null>(null),
    [msg, M] = useState('');
  const q = useQuery({
    queryKey: [...userKey(s.id), 'detail', id],
    queryFn: () => getUser(s, id),
  });
  const u = q.data;
  let calc,
    err = '';
  try {
    if (u && usd) calc = preview(u.quota, mode, usd, s.quotaPerUnit);
  } catch (e) {
    err = (e as Error).message;
  }
  const w = useMutation({
    ...writePolicy,
    mutationFn: async (action: 'enable' | 'disable' | 'quota') =>
      action === 'quota'
        ? adjustQuota(s, id, mode, usd)
        : manageUser(s, id, action),
    onSuccess: () => {
      amount('');
      M('更改已保存');
    },
    onError: (e) => M(`${e.message}。请核对最新余额或状态后再操作。`),
    onSettled: () => {
      C(null);
      return cache.invalidateQueries({ queryKey: userKey(s.id) });
    },
  });
  return (
    <ScreenShell
      title={u?.display_name || u?.username || '用户详情'}
      subtitle={`${s.name} · #${id}`}
    >
      {q.error && <Text>{q.error.message}</Text>}
      {u && (
        <>
          <Text>
            {u.username} · {u.group} · {u.status === 1 ? '已启用' : '已禁用'}
          </Text>
          <Text>
            剩余额度 {formatQuota(u.quota, s.quotaPerUnit, s.currencySymbol)}（
            {u.quota} quota）
          </Text>
          <AppButton
            disabled={w.isPending || (u.status === 1 && id === s.userId)}
            title={u.status === 1 ? '禁用用户' : '启用用户'}
            onPress={() => C(u.status === 1 ? 'disable' : 'enable')}
          />
          <BottomSheetModal
            visible={!!confirm}
            dismissible={!w.isPending}
            title="确认状态变更"
            onClose={() => C(null)}
          >
            {confirm && (
              <>
                <Text>
                  确认{confirm === 'disable' ? '禁用' : '启用'} {u.username}（#
                  {u.id}）？
                </Text>
                <AppButton
                  disabled={w.isPending}
                  title="确认更改状态"
                  onPress={() => w.mutate(confirm)}
                />
                <AppButton
                  disabled={w.isPending}
                  title="取消"
                  onPress={() => C(null)}
                />
              </>
            )}
          </BottomSheetModal>
          {(['add', 'subtract', 'set'] as const).map((m, i) => (
            <AppButton
              key={m}
              disabled={mode === m || w.isPending}
              title={['增加额度', '扣减额度', '设为指定值'][i]}
              onPress={() => modeSet(m)}
            />
          ))}
          <FormField
            label={`金额（${s.currencySymbol ?? '$'}）`}
            placeholder={`金额（${s.currencySymbol ?? '$'}）`}
            keyboardType="decimal-pad"
            editable={!w.isPending}
            value={usd}
            onChangeText={amount}
          />
          <Text>
            {calc
              ? `输入 ${calc.raw} quota；预计余额 ${calc.next} quota（${formatQuota(calc.next, s.quotaPerUnit, s.currencySymbol)}）`
              : err}
          </Text>
          <AppButton
            disabled={!calc || w.isPending}
            title="提交额度调整"
            onPress={() => w.mutate('quota')}
          />
        </>
      )}
      <Text accessibilityLiveRegion="polite">{msg}</Text>
    </ScreenShell>
  );
}
