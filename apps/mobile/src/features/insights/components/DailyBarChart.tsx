import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Bar, CartesianChart } from 'victory-native';
import { formatCompactMoney, minorDigits } from '../../../lib/money';
import { useTheme } from '../../../ui';
import type { DayTotal } from '../repository';
import { describeDailyChart } from '../chartDescriptions';
import { useChartFont } from './chartFont';

/** One bar per day of the month. */
export function DailyBarChart({ days, currency }: { days: DayTotal[]; currency: string }) {
  const { palette } = useTheme();
  const chartFont = useChartFont();
  const divisor = 10 ** minorDigits(currency);
  const data = useMemo(
    () => days.map(d => ({ day: d.day, amount: d.totalMinor / divisor })),
    [days, divisor],
  );
  const lastDay = days.length;

  return (
    <View
      style={styles.box}
      accessible
      accessibilityRole="image"
      accessibilityLabel={describeDailyChart(days, currency)}
    >
      <CartesianChart
        data={data}
        xKey="day"
        yKeys={['amount']}
        domain={{ y: [0] }}
        domainPadding={{ left: 8, right: 8, top: 16 }}
        xAxis={{
          font: chartFont,
          labelColor: palette.muted,
          lineColor: 'transparent',
          tickValues: [1, 8, 15, 22, lastDay],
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
        {({ points, chartBounds }) => (
          <Bar
            points={points.amount}
            chartBounds={chartBounds}
            color={palette.primary}
            innerPadding={0.35}
            roundedCorners={{ topLeft: 3, topRight: 3 }}
            animate={{ type: 'timing', duration: 400 }}
          />
        )}
      </CartesianChart>
    </View>
  );
}

const styles = StyleSheet.create({ box: { height: 190 } });
