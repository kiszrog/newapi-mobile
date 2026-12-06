import { balances, cached, prefer } from '../store/channel-balance-cache';
import { View } from 'react-native';
import { useState } from 'react';
import { useSnapshot } from 'valtio';
import * as Clipboard from 'expo-clipboard';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AppButton,
  FilterChip,
  HorizontalChipBar,
  BottomSheetModal,
  FormField,
  SearchBar,
  AlertBanner,
} from './ui';
import { BodyText as Text } from './ui/body-text';
import * as L from '../store/channel-categories';
import {
  saveChannel,
  fetchChannelModels,
  updateModels,
  channelKey,
  type ChannelFields,
} from '../services/channel';
import { channelTypes } from '../services/channel-types';
import type {
  NewApiServerConfig as Site,
  ChannelViewModel as Channel,
} from '../types/newapi';
export function CategoryTools({
  s,
  value,
  onChange,
}: {
  s: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const cats = useSnapshot(L.channelCategoryState).bySite[s]?.categories ?? [];
  const [open, O] = useState(false),
    [name, N] = useState(''),
    [id, I] = useState(''),
    [msg, M] = useState('');
  async function run(fn: () => Promise<unknown>) {
    try {
      await fn();
      I('');
      N('');
      M('');
    } catch (e) {
      M((e as Error).message);
    }
  }
  return (
    <>
      <HorizontalChipBar
        trailing={<FilterChip label="+ 管理分类" onPress={() => O(true)} />}
      >
        {[
          { id: '', name: '全部大类' },
          ...cats,
          { id: L.UNCLASSIFIED_ID, name: '未分类' },
        ].map((c) => (
          <FilterChip
            key={c.id}
            label={c.name}
            active={value === c.id}
            onPress={() => onChange(c.id)}
          />
        ))}
      </HorizontalChipBar>
      <BottomSheetModal
        visible={open}
        title="本地分类管理"
        onClose={() => O(false)}
      >
        {cats.map((c) => (
          <FilterChip
            key={c.id}
            label={c.name}
            active={id === c.id}
            onPress={() => {
              I(c.id);
              N(c.name);
            }}
          />
        ))}
        <FormField label="分类名称" value={name} onChangeText={N} />
        <AppButton
          title={id ? '重命名' : '新增分类'}
          onPress={() =>
            run(() =>
              id
                ? L.renameLocalCategory(s, id, name)
                : L.addLocalCategory(s, name),
            )
          }
        />
        {id && (
          <>
            <AppButton
              title="取消选择"
              onPress={() => {
                I('');
                N('');
              }}
            />
            <AppButton
              variant="danger"
              title="删除分类（渠道回到未分类）"
              onPress={() =>
                run(async () => {
                  await L.deleteLocalCategory(s, id);
                  if (value === id) onChange('');
                })
              }
            />
          </>
        )}
        {msg && <AlertBanner message={msg} />}
      </BottomSheetModal>
    </>
  );
}
export function CategoryTransfer({ s }: { s: string }) {
  const [open, O] = useState(false),
    [json, J] = useState(''),
    [msg, M] = useState('');
  return (
    <>
      <AppButton
        title="导入 / 导出本站本地分类"
        onPress={() => {
          J(L.exportSiteCategoriesJson(s));
          M('');
          O(true);
        }}
      />
      <BottomSheetModal
        visible={open}
        title="本地分类 JSON"
        onClose={() => O(false)}
      >
        <FormField
          label="导入将替换本站本地分类"
          multiline
          value={json}
          onChangeText={J}
        />
        <AppButton
          title="复制本站导出"
          onPress={() =>
            Clipboard.setStringAsync(L.exportSiteCategoriesJson(s)).then(
              () => M('已复制'),
              () => M('复制失败'),
            )
          }
        />
        <AppButton
          title="确认导入"
          onPress={() =>
            L.importSiteCategoriesJson(s, json).then(
              () => M('已导入'),
              (e) => M(e.message),
            )
          }
        />
        <Text>{msg}</Text>
      </BottomSheetModal>
    </>
  );
}
export function ChannelTools({ s, c }: { s: Site; c?: Channel }) {
  const wallet = useSnapshot(balances).rows;
  const cats = useSnapshot(L.channelCategoryState).bySite[s.id];
  const cache = useQueryClient();
  const [panel, P] = useState(''),
    [f, F] = useState<ChannelFields>({
      name: '',
      type: 1,
      key: '',
      base_url: '',
      group: 'default',
      models: '',
      weight: 0,
      priority: 0,
      model_mapping: '',
    }),
    [up, U] = useState<string[]>([]),
    [sel, S] = useState<string[]>([]),
    [query, Q] = useState(''),
    [msg, M] = useState('');
  const close = () => {
    P('');
    M('');
    F((v) => ({ ...v, key: '' }));
  };
  const w = useMutation({
    retry: false,
    mutationFn: async (op: string) => {
      if (op === 'pull' && c) {
        U(await fetchChannelModels(s, c.id));
        return;
      }
      if (op === 'models' && c) await updateModels(s, c.id, sel);
      else await saveChannel(s, f, c?.id);
      await Promise.all([
        cache.invalidateQueries({ queryKey: channelKey(s.id) }),
        cache.invalidateQueries({ queryKey: ['channel-health', s.id] }),
      ]);
      close();
    },
    onError: (e) => M(e.message),
  });
  function edit() {
    F({
      name: c?.name ?? '',
      type: c?.type ?? 1,
      key: '',
      base_url: c?.base_url ?? '',
      group: c?.group ?? 'default',
      models: c?.models ?? '',
      priority: c?.priority ?? 0,
      weight: c?.weight ?? 0,
      model_mapping: c?.model_mapping ?? '',
    });
    M('');
    P('edit');
  }
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {' '}
        <AppButton
          size="sm"
          title={c ? '编辑渠道' : '添加渠道'}
          onPress={edit}
        />
        {c && (
          <>
            <AppButton
              size="sm"
              title={`模型列表 (${c.modelList.length}) ›`}
              onPress={() => {
                M('');
                Q('');
                U([]);
                S(c.modelList);
                P('models');
              }}
            />
            <AppButton
              size="sm"
              title="指派本地分类"
              onPress={() => P('assign')}
            />
          </>
        )}
      </View>{' '}
      <BottomSheetModal
        visible={!!panel}
        dismissible={!w.isPending}
        title={
          panel === 'models'
            ? '模型列表'
            : panel === 'assign'
              ? '本地分类'
              : c
                ? '编辑渠道'
                : '新增渠道'
        }
        onClose={close}
      >
        {panel === 'assign' &&
          c &&
          [{ id: '', name: '未分类' }, ...(cats?.categories ?? [])].map((a) => (
            <FilterChip
              key={a.id}
              label={a.name}
              onPress={() =>
                L.assignChannelCategory(s.id, c.id, a.id).then(close, (e) =>
                  M(e.message),
                )
              }
            />
          ))}
        {panel === 'models' && c && (
          <>
            <SearchBar value={query} onChangeText={Q} />
            <AppButton
              title="复制已配置模型"
              onPress={() =>
                Clipboard.setStringAsync(c.modelList.join('\n')).then(
                  () => M('已复制'),
                  () => M('复制失败'),
                )
              }
            />
            <AppButton
              disabled={w.isPending}
              title="从上游拉取"
              onPress={() => w.mutate('pull')}
            />
            {[...new Set([...c.modelList, ...up])]
              .filter((m) => m.toLowerCase().includes(query.toLowerCase()))
              .map((m) => (
                <FilterChip
                  key={m}
                  label={`${m}${!c.modelList.includes(m) ? ' · 新增' : up.length && !up.includes(m) ? ' · 仅本站' : ''}`}
                  active={sel.includes(m)}
                  onPress={() =>
                    S((v) =>
                      v.includes(m) ? v.filter((x) => x !== m) : [...v, m],
                    )
                  }
                />
              ))}
            <AppButton
              disabled={w.isPending || !sel.length}
              title="保存勾选模型"
              onPress={() => w.mutate('models')}
            />
          </>
        )}
        {panel === 'edit' && (
          <>
            {c && (
              <>
                <Text>余额查询方式（仅本机）</Text>
                <HorizontalChipBar>
                  {(['auto', 'sub2api', 'newapi'] as const).map((v, i) => (
                    <FilterChip
                      key={v}
                      label={['自动探测', 'Sub2API 钱包', 'New API 钱包'][i]}
                      active={
                        (cached(wallet, s.id, c.id, c.base_url)
                          ?.preferredProvider ?? 'auto') === v
                      }
                      onPress={() => prefer(s.id, c.id, c.base_url, v)}
                    />
                  ))}
                </HorizontalChipBar>
              </>
            )}
            <HorizontalChipBar>
              {Object.entries(channelTypes).map(([v, n]) => (
                <FilterChip
                  key={v}
                  label={n}
                  active={+v === f.type}
                  onPress={() => F({ ...f, type: +v })}
                />
              ))}
            </HorizontalChipBar>
            {(
              [
                ['name', '名称'],
                ['key', c ? '新密钥（留空不变）' : '密钥'],
                ['base_url', 'Base URL'],
                ['group', '分组（逗号分隔）'],
                ['models', '模型（逗号分隔）'],
                ['priority', '优先级'],
                ['weight', '权重'],
                ['model_mapping', '模型重定向 JSON'],
              ] as const
            ).map(([k, l]) => (
              <FormField
                key={k}
                label={l}
                value={String(f[k])}
                secureTextEntry={k === 'key'}
                onChangeText={(v) =>
                  F({
                    ...f,
                    [k]: k === 'priority' || k === 'weight' ? Number(v) : v,
                  })
                }
              />
            ))}
            <AppButton
              disabled={w.isPending}
              title="保存渠道"
              onPress={() => w.mutate('save')}
            />
          </>
        )}
        {msg && <Text>{msg}</Text>}
      </BottomSheetModal>
    </>
  );
}
