import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AddManualScreen } from '../screens/AddManualScreen';
import { AddVoiceScreen } from '../screens/AddVoiceScreen';
import { BudgetsScreen } from '../screens/BudgetsScreen';
import { ExpenseDetailScreen } from '../screens/ExpenseDetailScreen';
import { renderScreenLayout } from './ScreenErrorBoundary';
import { TabNavigator } from './TabNavigator';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <Stack.Navigator screenLayout={renderScreenLayout}>
      <Stack.Screen name="Tabs" component={TabNavigator} options={{ headerShown: false }} />
      <Stack.Group screenOptions={{ presentation: 'modal' }}>
        <Stack.Screen
          name="AddVoice"
          component={AddVoiceScreen}
          options={{ title: 'Add by voice' }}
        />
        <Stack.Screen
          name="AddManual"
          component={AddManualScreen}
          options={({ route }) => ({
            title: route.params?.expenseId ? 'Edit expense' : 'Add expense',
          })}
        />
      </Stack.Group>
      <Stack.Screen name="Budgets" component={BudgetsScreen} options={{ title: 'Budgets' }} />
      <Stack.Screen
        name="ExpenseDetail"
        component={ExpenseDetailScreen}
        options={{ title: 'Expense' }}
      />
    </Stack.Navigator>
  );
}
