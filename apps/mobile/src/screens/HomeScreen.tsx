import React from 'react';
import { Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { formatMoney } from '../lib/money';
import { greetingFor } from '../lib/greeting';
import { Button, Card, Screen } from '../ui';

export function HomeScreen() {
  const navigation = useNavigation();

  return (
    <Screen title={greetingFor(new Date())} subtitle="Here's your month so far">
      <Card>
        <Text className="text-sm font-medium uppercase tracking-wider text-muted">This month</Text>
        <Text
          className="mt-2 text-5xl font-bold text-foreground"
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {formatMoney(0)}
        </Text>
        <Text className="mt-1 text-base text-muted">0 transactions</Text>
      </Card>

      <Card className="gap-3">
        <Text className="text-lg font-semibold text-foreground">Just say it 🎙️</Text>
        <Text className="text-base leading-6 text-muted">
          Tap the mic and say something like{' '}
          <Text className="italic text-foreground">“Spent 450 on lunch at Swiggy”</Text>.
        </Text>
        <Button
          label="Add manually instead"
          variant="secondary"
          onPress={() => navigation.navigate('AddManual')}
        />
      </Card>
    </Screen>
  );
}
