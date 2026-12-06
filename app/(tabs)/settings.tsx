import { router } from 'expo-router';
import { CategoryTransfer } from '@/src/components/station-tools';
import {
  SectionCard,
  AppButton,
  SegmentedControl,
  BottomSheetModal,
} from '@/src/components/ui';
import { BodyText as Text } from '@/src/components/ui/body-text';
import { useTheme } from '@/src/theme/theme-store';
import { useState } from 'react';

import { useSnapshot } from 'valtio';
import { ScreenShell } from '../../src/components/screen-shell';
import { SiteForm } from '../../src/components/site-form';
import {
  adminConfigState,
  removeSite,
  switchSite,
} from '../../src/store/admin-config';
export default function Settings() {
  const { mode, setMode } = useTheme();
  const s = useSnapshot(adminConfigState);
  const [edit, E] = useState<string | null>(null),
    [del, D] = useState(''),
    [error, F] = useState('');
  return (
    <ScreenShell title="站点设置" subtitle="管理服务器与连接凭证">
      <AppButton
        title="公告中心"
        onPress={() => router.push('/announcements')}
      />
      {s.activeAccountId && (
        <CategoryTransfer key={s.activeAccountId} s={s.activeAccountId} />
      )}
      <SectionCard title="外观">
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: 'dark', label: '深色黑金' },
            { value: 'light', label: '极简浅色' },
            { value: 'system', label: '跟随系统' },
          ]}
        />
      </SectionCard>
      {s.accounts.map((a) => (
        <SectionCard
          key={a.id}
          title={a.name}
          meta={a.baseUrl}
          badge={a.id === s.activeAccountId ? '当前' : undefined}
        >
          <AppButton
            title="切换"
            onPress={() => switchSite(a.id).catch((e) => F(e.message))}
          />
          <AppButton title="编辑" onPress={() => E(a.id)} />
          <AppButton
            title={del === a.id ? '确认删除' : '删除'}
            onPress={() => {
              if (del !== a.id) D(a.id);
              else removeSite(a.id).catch((e) => F(e.message));
            }}
          />
          {del === a.id && <AppButton title="取消删除" onPress={() => D('')} />}
        </SectionCard>
      ))}
      <AppButton title="添加站点" onPress={() => E('')} />
      <BottomSheetModal
        visible={edit !== null}
        title={edit ? '编辑站点' : '添加站点'}
        onClose={() => E(null)}
      >
        {edit !== null && (
          <SiteForm
            key={edit}
            site={s.accounts.find((a) => a.id === edit)}
            onSaved={() => E(null)}
          />
        )}
      </BottomSheetModal>
      <Text>{error}</Text>
    </ScreenShell>
  );
}
