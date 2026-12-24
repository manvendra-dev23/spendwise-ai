import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { currencySymbol, parseAmountInput } from '../../../lib/money';
import { Button, useTheme } from '../../../ui';

interface BudgetEditorProps {
  visible: boolean;
  title: string;
  currency: string;
  /** Current limit in minor units, if a budget exists. */
  initialMinor: number | null;
  onSave: (limitMinor: number) => void;
  onRemove?: () => void;
  onClose: () => void;
}

/** Bottom sheet to set a monthly limit. */
export function BudgetEditor({
  visible,
  title,
  currency,
  initialMinor,
  onSave,
  onRemove,
  onClose,
}: BudgetEditorProps) {
  const { palette } = useTheme();
  const [text, setText] = useState('');
  useEffect(() => {
    if (visible) setText(initialMinor ? String(initialMinor / 100) : '');
  }, [visible, initialMinor]);
  const limitMinor = parseAmountInput(text, currency);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          className="absolute inset-0 bg-black/50"
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View className="gap-4 rounded-t-3xl bg-surface p-6 pb-10">
          <Text className="text-lg font-semibold text-foreground">{title}</Text>
          <View className="flex-row items-center rounded-2xl border border-border bg-background px-4">
            <Text className="text-2xl font-semibold text-muted">{currencySymbol(currency)}</Text>
            <TextInput
              autoFocus
              value={text}
              onChangeText={setText}
              keyboardType="decimal-pad"
              placeholder="Monthly limit"
              placeholderTextColor={palette.muted}
              accessibilityLabel="Monthly limit"
              className="flex-1 py-4 pl-2 text-2xl font-semibold text-foreground"
              onSubmitEditing={() => limitMinor && onSave(limitMinor)}
            />
          </View>
          <Button
            label="Save"
            disabled={!limitMinor}
            className={limitMinor ? '' : 'opacity-40'}
            onPress={() => limitMinor && onSave(limitMinor)}
          />
          {onRemove ? <Button label="Remove budget" variant="danger" onPress={onRemove} /> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
