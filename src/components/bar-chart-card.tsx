import { CircleHelp } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/src/theme/theme-store';

type BarChartItem = {
  label: string;
  value: number;
  color?: string;
  meta?: string;
  hint?: string;
};

type BarChartCardProps = {
  title: string;
  subtitle: string;
  items: BarChartItem[];
  formatValue?: (value: number) => string;
};

export function BarChartCard({
  title,
  subtitle,
  items,
  formatValue = (value) => `${value}`,
}: BarChartCardProps) {
  const { palette } = useTheme();
  const [activeHint, setActiveHint] = useState<string | null>(null);
  const maxValue = Math.max(...items.map((item) => item.value), 1);

  return (
    <View
      className="rounded-[18px] border  p-4"
      style={{ borderColor: palette.border, backgroundColor: palette.surface }}
    >
      <Text
        className="text-xs font-semibold "
        style={{ color: palette.accent }}
      >
        {title}
      </Text>
      <Text
        numberOfLines={1}
        className="mt-1 text-xs font-medium "
        style={{ color: palette.muted }}
      >
        {subtitle}
      </Text>

      <View className="mt-4 gap-3">
        {items.map((item) => {
          const barWidth =
            `${Math.max((item.value / maxValue) * 100, item.value > 0 ? 8 : 0)}%` as `${number}%`;

          return (
            <View key={item.label} className="w-full">
              <View className="w-full flex-row items-center justify-between gap-3">
                <View className="flex-1 flex-row items-center gap-1.5 pr-3">
                  <Text
                    numberOfLines={1}
                    className="text-sm font-semibold "
                    style={{ color: palette.text }}
                  >
                    {item.label}
                  </Text>
                  {item.hint ? (
                    <Pressable
                      className="h-4 w-4 items-center justify-center rounded-full "
                      style={{ backgroundColor: palette.surfaceSoft }}
                      onPress={() =>
                        setActiveHint(
                          activeHint === item.label ? null : item.label,
                        )
                      }
                    >
                      <CircleHelp color={palette.accent} size={11} />
                    </Pressable>
                  ) : null}
                </View>
                <Text
                  className="text-sm font-bold "
                  style={{ color: palette.text }}
                >
                  {formatValue(item.value)}
                </Text>
              </View>

              {item.hint && activeHint === item.label ? (
                <View
                  className="mt-2 rounded-[12px]  px-3 py-2"
                  style={{ backgroundColor: palette.surfaceSoft }}
                >
                  <Text
                    className="text-[11px] leading-4 "
                    style={{ color: palette.muted }}
                  >
                    {item.hint}
                  </Text>
                </View>
              ) : null}

              <View className="mt-1 flex-row items-end justify-between gap-3">
                <View className="flex-1 pr-3">
                  {item.meta ? (
                    <Text
                      numberOfLines={1}
                      className="text-[11px] font-medium "
                      style={{ color: palette.muted }}
                    >
                      {item.meta}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View
                className="mt-2 h-[10px] overflow-hidden rounded-full "
                style={{ backgroundColor: palette.surfaceSoft }}
              >
                <View
                  className="h-full rounded-full"
                  style={{
                    width: barWidth,
                    backgroundColor: item.color || palette.accent,
                  }}
                />
              </View>
            </View>
          );
        })}

        {items.length === 0 ? (
          <Text className="text-sm " style={{ color: palette.muted }}>
            暂无可视化数据
          </Text>
        ) : null}
      </View>
    </View>
  );
}
