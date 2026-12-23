import React from 'react';
import { Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { Card, Screen } from '../ui';

type Props = NativeStackScreenProps<RootStackParamList, 'ExpenseDetail'>;

export function ExpenseDetailScreen({ route }: Props) {
  return (
    <Screen withTopInset={false}>
      <Card>
        <Text className="text-base text-muted">Expense {route.params.id}</Text>
      </Card>
    </Screen>
  );
}
