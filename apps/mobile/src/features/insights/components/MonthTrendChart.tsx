import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { CartesianChart, Line, Scatter } from 'victory-native';
import { dateFromKey } from '../../../lib/dates';
import { formatCompactMoney, minorDigits } from '../../../lib/money';
import { useTheme } from '../../../ui';
import type { MonthTotal } from '../repository';
import { describeMonthChart } from '../chartDescriptions';
import { useChartFont } from './chartFont';

const monthShort = (monthKey: string) =>
  dateFromKey(`${monthKey}-01`).toLocaleDateString('en-IN', { month: 'short' });

/** Spending per month, last few months, as a line. */
export function MonthTrendChart({ months, currency }: { months: MonthTotal[]; currency: string }) {
  const { palette } = useTheme();
  const chartFont = useChartFont();
  const divisor = 10 ** minorDigits(currency);
  const data = useMemo(
    () => months.map((m, index) => ({ index, spent: m.spentMinor / divisor })),
    [months, divisor],
  );

  return (
    <View
      style={styles.box}
      accessible
      accessibilityRole="image"
      accessibilityLabel={describeMonthChart(months, currency)}
    >
      <CartesianChart
        data={data}
        xKey="index"
        yKeys={['spent']}
        domain={{ y: [0] }}
        domainPadding={{ left: 20, right: 20, top: 20 }}
        xAxis={{
          font: chartFont,
          labelColor: palette.muted,
          lineColor: 'transparent',
          tickValues: data.map(d => d.index),
          formatXLabel: index => {
            const month = months[Number(index)];
            return month ? monthShort(month.monthKey) : '';
          },
        }}
        yAxis={[
          {
            font: chartFont,
            labelColor: palette.muted,
            lineColor: palette.border,
            tickCount: 4,
            formatYLabel: value => formatCompactMoney(Number(value) * divisor, currency),
          },
        ]}
      >
        {({ points }) => (
          <>
            <Line
              points={points.spent}
              color={palette.primary}
              strokeWidth={3}
              curveType="monotoneX"
              animate={{ type: 'timing', duration: 400 }}
            />
            <Scatter points={points.spent} radius={4} color={palette.primary} />
          </>
        )}
      </CartesianChart>
    </View>
  );
}

const styles = StyleSheet.create({ box: { height: 190 } });
