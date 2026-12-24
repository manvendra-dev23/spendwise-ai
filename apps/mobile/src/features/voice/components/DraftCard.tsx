import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { AlertTriangle, X } from 'lucide-react-native';
import type { CategoryRow } from '../../../db/schema';
import { addDaysToKey, formatDayLabel, toLocalDateKey } from '../../../lib/dates';
import { currencySymbol, minorDigits, parseAmountInput } from '../../../lib/money';
import { Card, Chip, tabularNums, useTheme } from '../../../ui';
import { minorToRawInput } from '../../expenses/amountInput';
import { MERCHANT_MAX_LENGTH, NOTE_MAX_LENGTH, type PaymentMethod } from '../../expenses/types';
import { LOW_CONFIDENCE, type VoiceDraft } from '../drafts';

const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'upi', label: 'UPI' },
  { id: 'cash', label: 'Cash' },
  { id: 'card', label: 'Card' },
];

interface Props {
  draft: VoiceDraft;
  categories: CategoryRow[];
  forceReview?: boolean;
  onChange: (patch: Partial<Omit<VoiceDraft, 'key'>>) => void;
  onRemove: () => void;
}

/** One parsed transaction, every field one tap (or one edit) away from fixed. */
export function DraftCard({ draft, categories, forceReview, onChange, onRemove }: Props) {
  const { palette } = useTheme();
  const decimals = minorDigits(draft.currency);
  const [amountRaw, setAmountRaw] = useState(() => minorToRawInput(draft.amountMinor, decimals));
  useEffect(
    () => setAmountRaw(minorToRawInput(draft.amountMinor, decimals)),
    [draft.amountMinor, decimals],
  );

  // The parsed category goes first so it's visible without scrolling. Fixed on
  // first render: re-sorting on every tap would make the chips jump.
  const [initialCategory] = useState(draft.categoryId);
  const orderedCategories = useMemo(
    () =>
      [...categories].sort(
        (a, b) => Number(b.id === initialCategory) - Number(a.id === initialCategory),
      ),
    [categories, initialCategory],
  );

  const now = new Date();
  const today = toLocalDateKey(now);
  const yesterday = addDaysToKey(today, -1);
  const isIncome = draft.categoryId === 'income';
  const needsReview = forceReview || draft.confidence < LOW_CONFIDENCE;

  const commitAmount = () => {
    const minor = parseAmountInput(amountRaw, draft.currency);
    if (minor !== null && minor > 0) onChange({ amountMinor: minor });
    else setAmountRaw(minorToRawInput(draft.amountMinor, decimals));
  };

  return (
    <Card className="gap-4">
      <View className="flex-row items-center">
        <Text className={`text-3xl font-bold ${isIncome ? 'text-success' : 'text-foreground'}`}>
          {isIncome ? '+' : ''}
          {currencySymbol(draft.currency)}
        </Text>
        <TextInput
          accessibilityLabel="Amount"
          value={amountRaw}
          onChangeText={setAmountRaw}
          onEndEditing={commitAmount}
          onBlur={commitAmount}
          keyboardType="decimal-pad"
          selectTextOnFocus
          className={`flex-1 text-3xl font-bold ${isIncome ? 'text-success' : 'text-foreground'}`}
          style={tabularNums}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Remove this expense"
          hitSlop={12}
          onPress={onRemove}
          className="rounded-full bg-surface-muted p-2 active:opacity-70"
        >
          <X color={palette.muted} size={18} />
        </Pressable>
      </View>

      {needsReview ? (
        <View className="flex-row items-center gap-2">
          <AlertTriangle color={palette.warning} size={16} />
          <Text className="text-sm text-warning">Not sure about this one. Check the details.</Text>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2"
      >
        {orderedCategories.map(category => (
          <Chip
            key={category.id}
            label={category.name}
            selected={draft.categoryId === category.id}
            onPress={() => onChange({ categoryId: category.id })}
          />
        ))}
      </ScrollView>

      <View className="gap-2">
        <TextInput
          value={draft.merchant ?? ''}
          onChangeText={text => onChange({ merchant: text || null })}
          accessibilityLabel="Where (merchant)"
          placeholder="Where? e.g. Swiggy"
          placeholderTextColor={palette.muted}
          maxLength={MERCHANT_MAX_LENGTH}
          className="rounded-xl border border-border bg-background px-4 py-3 text-base text-foreground"
        />
        <TextInput
          value={draft.note ?? ''}
          onChangeText={text => onChange({ note: text || null })}
          accessibilityLabel="Note"
          placeholder="Note"
          placeholderTextColor={palette.muted}
          maxLength={NOTE_MAX_LENGTH}
          className="rounded-xl border border-border bg-background px-4 py-3 text-base text-foreground"
        />
      </View>

      <View className="flex-row flex-wrap gap-2">
        <Chip
          label="Today"
          selected={draft.dateKey === today}
          onPress={() => onChange({ dateKey: today })}
        />
        <Chip
          label="Yesterday"
          selected={draft.dateKey === yesterday}
          onPress={() => onChange({ dateKey: yesterday })}
        />
        {draft.dateKey !== today && draft.dateKey !== yesterday ? (
          <Chip label={formatDayLabel(draft.dateKey, now)} selected />
        ) : null}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {PAYMENT_METHODS.map(method => (
          <Chip
            key={method.id}
            label={method.label}
            selected={draft.paymentMethod === method.id}
            onPress={() =>
              onChange({ paymentMethod: draft.paymentMethod === method.id ? null : method.id })
            }
          />
        ))}
      </View>
    </Card>
  );
}
