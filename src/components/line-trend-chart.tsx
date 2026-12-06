import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { useTheme } from '@/src/theme/theme-store';
import { radii, tabularNumberStyle } from '@/src/theme/tokens';

export interface TrendPoint {
  timestampSec?: number;
  label: string;
  value: number;
}

export interface LineTrendChartV2Props {
  points: TrendPoint[];
  title: string;
  totalLabel?: string;
  rangeMode?: '1h' | '24h' | '7d' | '30d';
  formatValue?: (value: number) => string;
  compact?: boolean;
}

/**
 * 按时间窗精简 X 轴刻度标签，彻底解决 2026/12/5 上午2:00:00 挤爆重叠问题
 */
export function formatAxisTick(
  point: TrendPoint,
  rangeMode: '1h' | '24h' | '7d' | '30d' = '24h',
): string {
  const date =
    point.timestampSec !== undefined
      ? new Date(point.timestampSec * 1000)
      : new Date(point.label);
  if (Number.isNaN(date.getTime())) {
    return point.label.slice(0, 8);
  }
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');

  if (rangeMode === '1h' || rangeMode === '24h') {
    return `${hh}:${mi}`;
  }
  return `${mm}/${dd}`;
}

export function selectEvenTicks<T>(items: T[], maxTicks = 4): T[] {
  if (items.length <= maxTicks) return items;
  const result: T[] = [];
  const last = items.length - 1;
  for (let i = 0; i < maxTicks; i++) {
    const idx = Math.round((i * last) / (maxTicks - 1));
    result.push(items[idx]);
  }
  return result;
}

export function LineTrendChartV2({
  points,
  title,
  totalLabel,
  rangeMode = '24h',
  formatValue = (v) => String(v),
  compact = false,
}: LineTrendChartV2Props) {
  const { palette } = useTheme();
  const width = 320;
  const height = compact ? 104 : 138;
  const padTop = 10;
  const padBottom = 10;
  const plotHeight = height - padTop - padBottom;

  const safePoints = points.length > 0 ? points : [{ label: '--', value: 0 }];
  const maxValue = Math.max(...safePoints.map((p) => p.value), 1);
  const minValue = Math.min(...safePoints.map((p) => p.value), 0);
  const range = Math.max(maxValue - minValue, 1);

  const gradientId = useMemo(
    () => `trendFill-${title.replace(/[^a-zA-Z0-9_-]/g, '')}-${palette.mode}`,
    [palette.mode, title],
  );

  const linePath = safePoints
    .map((point, index) => {
      const x =
        safePoints.length === 1
          ? width / 2
          : (index / (safePoints.length - 1)) * width;
      const y =
        padTop + plotHeight - ((point.value - minValue) / range) * plotHeight;
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const areaPath =
    safePoints.length > 1
      ? `${linePath} L ${width} ${height} L 0 ${height} Z`
      : `M 0 ${height} L ${width} ${height} Z`;

  const latest = safePoints[safePoints.length - 1]?.value ?? 0;
  const ticks = selectEvenTicks(safePoints, 4);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: palette.accent }]}>{title}</Text>
        {totalLabel ? (
          <Text style={[styles.subTag, { color: palette.muted }]}>
            {totalLabel}
          </Text>
        ) : null}
      </View>

      <Text
        style={[styles.headline, tabularNumberStyle, { color: palette.text }]}
      >
        {formatValue(latest)}
      </Text>

      <View style={[styles.chartBox, { backgroundColor: palette.surfaceSoft }]}>
        <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
          <Defs>
            <LinearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <Stop
                offset="0%"
                stopColor={palette.chartLine}
                stopOpacity="0.32"
              />
              <Stop
                offset="100%"
                stopColor={palette.chartLine}
                stopOpacity="0.01"
              />
            </LinearGradient>
          </Defs>

          {[0.25, 0.5, 0.75].map((ratio) => (
            <Line
              key={ratio}
              x1="0"
              y1={height * ratio}
              x2={width}
              y2={height * ratio}
              stroke={palette.chartGrid}
              strokeWidth="1"
              strokeDasharray="3 4"
            />
          ))}

          <Path d={areaPath} fill={`url(#${gradientId})`} />
          <Path
            d={linePath}
            fill="none"
            stroke={palette.chartLine}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </Svg>

        <View style={styles.axisRow}>
          {ticks.map((pt, idx) => (
            <Text
              key={`${pt.label}-${idx}`}
              numberOfLines={1}
              style={[
                styles.axisLabel,
                tabularNumberStyle,
                { color: palette.muted },
              ]}
            >
              {formatAxisTick(pt, rangeMode)}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
  },
  subTag: {
    fontSize: 11,
    fontWeight: '500',
  },
  headline: {
    marginTop: 4,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  chartBox: {
    marginTop: 12,
    borderRadius: radii.md,
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 8,
    overflow: 'hidden',
  },
  axisRow: {
    marginTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  axisLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
});
