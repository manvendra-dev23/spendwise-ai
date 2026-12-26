import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Delete } from '../../../ui/icons';
import { useTheme } from '../../../ui';
import type { KeypadKey } from '../amountInput';

const ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'backspace'],
];

export function AmountKeypad({ onKey }: { onKey: (key: KeypadKey) => void }) {
  const { palette } = useTheme();

  return (
    <View className="gap-2">
      {ROWS.map(row => (
        <View key={row.join('')} className="flex-row gap-2">
          {row.map(key => (
            <Pressable
              key={key}
              testID={`keypad-${key}`}
              accessibilityRole="button"
              accessibilityLabel={
                key === 'backspace' ? 'Delete digit' : key === '.' ? 'Decimal point' : key
              }
              onPress={() => onKey(key)}
              className="h-14 flex-1 items-center justify-center rounded-2xl bg-surface-muted active:opacity-60"
            >
              {key === 'backspace' ? (
                <Delete color={palette.foreground} size={24} />
              ) : (
                <Text className="text-2xl font-medium text-foreground">{key}</Text>
              )}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}
