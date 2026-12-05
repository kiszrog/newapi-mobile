import { router } from 'expo-router';
import { SiteForm } from '../src/components/site-form';
import { ScreenShell } from '../src/components/screen-shell';
export default function Login() {
  return (
    <ScreenShell title="连接 New API" subtitle="管理员登录">
      <SiteForm onSaved={() => router.replace('/monitor')} />
    </ScreenShell>
  );
}
