import { SectionCard, SearchBar } from '@/src/components/ui';
import { BodyText as Text } from '@/src/components/ui/body-text';
import { useState } from 'react';

import { useQuery } from '@tanstack/react-query';
import { useSnapshot } from 'valtio';
import { adminConfigState } from '../../src/store/admin-config';
import { groupKey, listGroups } from '../../src/services/group';
import { ScreenShell } from '../../src/components/screen-shell';

export default function Groups() {
  const s = useSnapshot(adminConfigState);
  const site = s.accounts.find((x) => x.id === s.activeAccountId);
  const [filter, F] = useState('');
  const q = useQuery({
    queryKey: groupKey(s.activeAccountId),
    enabled: !!site,
    queryFn: () => listGroups(site!),
  });
  return (
    <ScreenShell
      title="分组"
      subtitle={`${site?.name ?? ''} · 总分组数 ${q.data?.length ?? '—'}`}
    >
      <SearchBar placeholder="搜索分组名称" value={filter} onChangeText={F} />
      {q.error && <Text>{q.error.message}</Text>}
      {q.data
        ?.filter((g) => g.includes(filter))
        .map((g) => <SectionCard key={g} title={g} />)}
    </ScreenShell>
  );
}
