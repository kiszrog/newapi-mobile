import { useState } from 'react';
import { Button, Text, View } from 'react-native';
import { useSnapshot } from 'valtio';
import { ScreenShell } from '../../src/components/screen-shell';
import { SiteForm } from '../../src/components/site-form';
import {
  adminConfigState,
  removeSite,
  switchSite,
} from '../../src/store/admin-config';
export default function Settings() {
  const s = useSnapshot(adminConfigState);
  const [edit, E] = useState<string | null>(null),
    [del, D] = useState(''),
    [error, F] = useState('');
  return (
    <ScreenShell title="站点设置" subtitle="管理服务器与连接凭证">
      {s.accounts.map((a) => (
        <View key={a.id}>
          <Text>
            {a.name}
            {s.activeAccountId === a.id ? ' · 当前' : ''}
          </Text>
          <Text>{a.baseUrl}</Text>
          <Button
            title="切换"
            onPress={() => switchSite(a.id).catch((e) => F(e.message))}
          />
          <Button title="编辑" onPress={() => E(a.id)} />
          <Button
            title={del === a.id ? '确认删除' : '删除'}
            onPress={() => {
              if (del !== a.id) D(a.id);
              else removeSite(a.id).catch((e) => F(e.message));
            }}
          />
          {del === a.id && <Button title="取消删除" onPress={() => D('')} />}
        </View>
      ))}
      <Button title="添加站点" onPress={() => E('')} />
      {edit !== null && (
        <SiteForm
          key={edit}
          site={s.accounts.find((a) => a.id === edit)}
          onSaved={() => E(null)}
        />
      )}
      {edit !== null && <Button title="关闭表单" onPress={() => E(null)} />}
      <Text>{error}</Text>
    </ScreenShell>
  );
}
