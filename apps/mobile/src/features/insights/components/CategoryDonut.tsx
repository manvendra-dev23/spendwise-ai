import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pie, PolarChart } from 'victory-native';

export interface DonutSlice extends Record<string, unknown> {
  label: string;
  value: number;
  color: string;
}

/** Share of the month's spending by category, with the total in the middle. */
export function CategoryDonut({
  slices,
  centerLabel,
  centerValue,
}: {
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
}) {
  return (
    <View style={styles.box} accessible accessibilityLabel={`${centerLabel} ${centerValue}`}>
      <PolarChart data={slices} labelKey="label" valueKey="value" colorKey="color">
        <Pie.Chart innerRadius="70%" padAngle={slices.length > 1 ? 1.5 : 0} />
      </PolarChart>
      <View
        style={StyleSheet.absoluteFill}
        className="items-center justify-center"
        pointerEvents="none"
      >
        <Text className="text-xs uppercase tracking-wider text-muted">{centerLabel}</Text>
        <Text className="mt-1 text-xl font-bold text-foreground">{centerValue}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ box: { height: 210 } });
