import { Text, type TextProps } from 'react-native';
import { useTheme } from '@/src/theme/theme-store';
export function BodyText({ style, ...props }: TextProps) {
  const { palette } = useTheme();
  return (
    <Text
      {...props}
      style={[{ color: palette.textSoft, fontSize: 14, lineHeight: 21 }, style]}
    />
  );
}
