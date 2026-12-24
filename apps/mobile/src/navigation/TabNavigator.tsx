import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ChartPie, House, ReceiptText, Settings } from 'lucide-react-native';
import { HomeScreen } from '../screens/HomeScreen';
import { InsightsScreen } from '../screens/InsightsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { TransactionsScreen } from '../screens/TransactionsScreen';
import { fontScaleCap, useTheme } from '../ui';
import { MicTabButton } from './MicTabButton';
import { renderScreenLayout } from './ScreenErrorBoundary';
import type { TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();

const EmptyScreen = () => null;
const renderMicButton = () => <MicTabButton />;

type IconComponent = typeof House;
const tabIcon =
  (Icon: IconComponent) =>
  ({ color, size }: { color: string; size: number }) =>
    <Icon color={color} size={size} />;

/** Tab label with a capped text size, so "Transactions" isn't cut to "Trans…". */
const renderTabLabel = ({ color, children }: { color: string; children: string }) => (
  <Text
    numberOfLines={1}
    adjustsFontSizeToFit
    maxFontSizeMultiplier={fontScaleCap.tabLabel}
    style={[styles.tabLabel, { color }]}
  >
    {children}
  </Text>
);

export function TabNavigator() {
  const { palette } = useTheme();

  return (
    <Tab.Navigator
      // Inside each tab, so a failing tab keeps the tab bar.
      screenLayout={renderScreenLayout}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.muted,
        tabBarStyle: { backgroundColor: palette.surface, borderTopColor: palette.border },
        tabBarLabel: renderTabLabel,
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarIcon: tabIcon(House) }} />
      <Tab.Screen
        name="Transactions"
        component={TransactionsScreen}
        options={{ tabBarIcon: tabIcon(ReceiptText) }}
      />
      <Tab.Screen
        name="Mic"
        component={EmptyScreen}
        options={{ tabBarButton: renderMicButton, tabBarAccessibilityLabel: 'Add by voice' }}
      />
      <Tab.Screen
        name="Insights"
        component={InsightsScreen}
        options={{ tabBarIcon: tabIcon(ChartPie) }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ tabBarIcon: tabIcon(Settings) }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabLabel: { fontSize: 11, fontWeight: '500' },
});
