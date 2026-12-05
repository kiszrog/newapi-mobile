import { useState } from 'react';
import { Button, Text, TextInput, View } from 'react-native';
import { customHeaders, siteOrigin } from '../lib/newApiClient';
import { DEFAULT_QUOTA_PER_UNIT, resolveCurrency } from '../lib/quota';
import { verifySite } from '../services/status';
import { saveSite } from '../store/admin-config';
import type { NewApiServerConfig } from '../types/newapi';
export function SiteForm({
  site,
  onSaved,
}: {
  site?: NewApiServerConfig;
  onSaved?: () => void;
}) {
  const [name, N] = useState(site?.name ?? ''),
    [url, U] = useState(site?.baseUrl ?? ''),
    [uid, I] = useState(site ? String(site.userId) : ''),
    [token, T] = useState(site?.accessToken ?? ''),
    [headers, H] = useState(JSON.stringify(site?.customHeaders ?? {})),
    [open, O] = useState(false),
    [preferred, choose] = useState(
      site?.preferredCurrencySymbol ?? site?.currencySymbol ?? '$',
    ),
    [base, B] = useState<0 | 1>(site?.pageIndexBase ?? 1),
    [busy, Q] = useState(false),
    [msg, M] = useState('');
  async function test(save: boolean) {
    Q(true);
    M('');
    try {
      const baseUrl = siteOrigin(url);
      if (
        !/^\d+$/.test(uid) ||
        !Number.isSafeInteger(Number(uid)) ||
        Number(uid) < 1 ||
        !token.trim()
      )
        throw Error('请填写有效的 User ID 与 Token');
      let parsed: unknown;
      try {
        parsed = JSON.parse(headers.trim() || '{}');
      } catch {
        throw Error('自定义请求头不是有效的 JSON');
      }
      const s: NewApiServerConfig = {
        id: site?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: name.trim() || new URL(baseUrl).host,
        baseUrl,
        userId: Number(uid),
        accessToken: token.trim(),
        customHeaders: customHeaders(parsed),
        pageIndexBase: base,
      };
      const { status, user } = await verifySite(s);
      const unit = status.quota_per_unit || DEFAULT_QUOTA_PER_UNIT;
      const symbol = resolveCurrency(status, preferred);
      M(
        `连接成功 · ${status.version} · role ${user.role} · quota_per_unit ${unit} · ${symbol}`,
      );
      if (save) {
        await saveSite({
          ...s,
          quotaPerUnit: unit,
          currencySymbol: symbol,
          preferredCurrencySymbol: preferred,
          serverVersion: status.version,
          displayInCurrency: status.display_in_currency,
        });
        onSaved?.();
      }
    } catch (e) {
      M((e as Error).message);
    } finally {
      Q(false);
    }
  }
  function field(
    label: string,
    value: string,
    set: (v: string) => void,
    secret = false,
  ) {
    return (
      <View>
        <Text>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          editable={!busy}
          value={value}
          onChangeText={set}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={secret}
          style={{
            minHeight: 42,
            borderBottomWidth: 1,
            borderColor: '#94a3b8',
          }}
        />
      </View>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      {field('站点名称', name, N)}
      {field('站点根地址（HTTPS）', url, U)}
      {field('管理员 User ID', uid, I)}
      {field('系统访问 Token', token, T, true)}
      <Button
        title={`${open ? '收起' : '展开'}自定义请求头（可选）`}
        onPress={() => O(!open)}
      />
      {open && field('请求头 JSON', headers, H, true)}
      <Button
        disabled={busy}
        title={`分页起始页：${base}`}
        onPress={() => B(base === 1 ? 0 : 1)}
      />
      <Button
        disabled={busy}
        title={`备用货币符号：${preferred}（站点返回值优先）`}
        onPress={() => choose(preferred === '$' ? '¥' : '$')}
      />
      <Text accessibilityLiveRegion="polite">{msg}</Text>
      <Button disabled={busy} title="测试连接" onPress={() => test(false)} />
      <Button disabled={busy} title="验证并保存" onPress={() => test(true)} />
    </View>
  );
}
