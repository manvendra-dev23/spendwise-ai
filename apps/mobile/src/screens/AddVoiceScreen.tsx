import React from 'react';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Mic } from 'lucide-react-native';
import { Button, Screen, useTheme } from '../ui';

export function AddVoiceScreen() {
  const navigation = useNavigation();
  const { palette } = useTheme();

  return (
    <Screen withTopInset={false}>
      <View className="items-center py-10">
        <View className="h-32 w-32 items-center justify-center rounded-full bg-primary/15">
          <View className="h-24 w-24 items-center justify-center rounded-full bg-primary">
            <Mic color={palette['primary-foreground']} size={44} />
          </View>
        </View>
        <Text className="mt-8 text-xl font-semibold text-foreground">Hold to talk</Text>
        <Text className="mt-2 text-center text-base text-muted">
          Voice capture arrives in Phase 2.
        </Text>
      </View>
      <Button
        label="Type it instead"
        variant="secondary"
        onPress={() => navigation.navigate('AddManual')}
      />
    </Screen>
  );
}
