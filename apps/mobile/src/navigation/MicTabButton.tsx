import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Mic } from 'lucide-react-native';
import { useTheme } from '../ui';

/** Raised centre button in the tab bar: the app's main action, always one tap away. */
export function MicTabButton() {
  const navigation = useNavigation();
  const { palette } = useTheme();

  return (
    <View style={styles.wrapper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add expense by voice"
        accessibilityHint="Opens voice capture"
        onPress={() => navigation.navigate('AddVoice')}
        className="h-16 w-16 items-center justify-center rounded-full bg-primary active:opacity-80"
        style={[styles.shadow, { shadowColor: palette.primary }]}
      >
        <Mic color={palette['primary-foreground']} size={28} strokeWidth={2.25} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, alignItems: 'center', marginTop: -20 },
  shadow: {
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
  },
});
