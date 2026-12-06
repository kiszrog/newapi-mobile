import { useQuery } from '@tanstack/react-query';
import { useSnapshot } from 'valtio';
import { adminConfigState } from '../store/admin-config';
import { rootAccess } from '../services/options';
import { BodyText as Text } from './ui/body-text';
import type { NewApiServerConfig as Site } from '../types/newapi';
export function useSite() {
  const st = useSnapshot(adminConfigState);
  return st.accounts.find((a) => a.id === st.activeAccountId);
}
export function useRoot(s: Site) {
  return useQuery({
    queryKey: ['root-access', s.id, s.userId],
    queryFn: () => rootAccess(s),
  });
}
// Deliberately render text, never raw HTML or remote images from an announcement.
export function MarkdownPreview({ value }: { value: string }) {
  return (
    <>
      {value.split('\n').map((line, i) => {
        const h = line.match(/^(#{1,6})\s+(.*)/);
        return (
          <Text
            key={i}
            style={h ? { fontSize: 20, fontWeight: '700' } : undefined}
          >
            {(h ? h[2] : line.replace(/^[-*] /, '• '))
              .split(/(\*\*[^*]+\*\*|`[^`]+`)/)
              .map((part, j) =>
                part.startsWith('**') ? (
                  <Text key={j} style={{ fontWeight: 'bold' }}>
                    {part.slice(2, -2)}
                  </Text>
                ) : part.startsWith('`') ? (
                  <Text key={j} style={{ fontFamily: 'monospace' }}>
                    {part.slice(1, -1)}
                  </Text>
                ) : (
                  part
                ),
              )}
          </Text>
        );
      })}
    </>
  );
}
