import React, { useMemo, useState } from 'react';
import { Platform, Text, TextInput, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { dateFromKey, formatDayLabel, toLocalDateKey, withDay } from '../../../lib/dates';
import { currencySymbol, minorDigits, parseAmountInput } from '../../../lib/money';
import { Button, Chip, SectionLabel, tabularNums, useTheme } from '../../../ui';
import { useSettingsStore } from '../../settings/store';
import {
  applyKeypadKey,
  formatAmountDisplay,
  minorToRawInput,
  type KeypadKey,
} from '../amountInput';
import { useCategories } from '../hooks';
import { typeForCategory } from '../repository';
import {
  MERCHANT_MAX_LENGTH,
  NOTE_MAX_LENGTH,
  type Expense,
  type ExpenseInput,
  type PaymentMethod,
} from '../types';
import { AmountKeypad } from './AmountKeypad';
import { CategoryGrid } from './CategoryGrid';

const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'upi', label: 'UPI' },
  { id: 'cash', label: 'Cash' },
  { id: 'card', label: 'Card' },
  { id: 'other', label: 'Other' },
];

interface ExpenseFormProps {
  /** Present when editing. */
  initial?: Expense;
  submitLabel: string;
  submitting?: boolean;
  /** Edit mode receives only the fields that changed. */
  onSubmit: (input: ExpenseInput) => void;
}

export function ExpenseForm({ initial, submitLabel, submitting, onSubmit }: ExpenseFormProps) {
  const { palette, scheme } = useTheme();
  const { categories } = useCategories();
  const currency = useSettingsStore(state => state.currency);
  const lastPaymentMethod = useSettingsStore(state => state.lastPaymentMethod);
  const decimals = minorDigits(initial?.currency ?? currency);

  const [amountRaw, setAmountRaw] = useState(() =>
    initial ? minorToRawInput(initial.amountMinor, decimals) : '',
  );
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null);
  const [dateKey, setDateKey] = useState(() => initial?.localDate ?? toLocalDateKey(new Date()));
  const [showIosPicker, setShowIosPicker] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(
    initial ? initial.paymentMethod : lastPaymentMethod,
  );
  const [merchant, setMerchant] = useState(initial?.merchant ?? '');
  const [note, setNote] = useState(initial?.note ?? '');

  const now = useMemo(() => new Date(), []);
  const todayKey = toLocalDateKey(now);
  const yesterdayKey = toLocalDateKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12),
  );
  const isCustomDate = dateKey !== todayKey && dateKey !== yesterdayKey;

  const amountMinor = parseAmountInput(amountRaw, initial?.currency ?? currency);
  const canSubmit = amountMinor !== null && amountMinor > 0 && categoryId !== null && !submitting;
  const isIncome = categoryId !== null && typeForCategory(categoryId) === 'income';

  const onKey = (key: KeypadKey) => setAmountRaw(current => applyKeypadKey(current, key, decimals));

  const openDatePicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: dateFromKey(dateKey),
        mode: 'date',
        maximumDate: now,
        onChange: (event, date) => {
          if (event.type === 'set' && date) {
            setDateKey(toLocalDateKey(date));
          }
        },
      });
    } else {
      setShowIosPicker(visible => !visible);
    }
  };

  const submit = () => {
    if (!canSubmit || amountMinor === null || categoryId === null) {
      return;
    }
    // Keep the original time when editing without changing the day; otherwise use
    // the current time-of-day on the chosen day (keeps same-day ordering sensible).
    const occurredAt =
      initial && dateKey === initial.localDate
        ? new Date(initial.occurredAt)
        : withDay(dateKey, new Date());
    onSubmit({
      amountMinor,
      categoryId,
      occurredAt,
      merchant,
      note,
      paymentMethod,
      currency: initial?.currency ?? currency,
    });
  };

  return (
    <View className="gap-6">
      <View className="items-center pt-2">
        <Text className="text-sm font-medium uppercase tracking-wider text-muted">
          {isIncome ? 'Received' : 'Spent'}
        </Text>
        <Text
          accessibilityLabel={`Amount ${amountRaw || '0'}`}
          adjustsFontSizeToFit
          numberOfLines={1}
          className={`mt-1 text-6xl font-bold ${
            amountRaw ? (isIncome ? 'text-success' : 'text-foreground') : 'text-muted'
          }`}
          style={tabularNums}
        >
          {currencySymbol(initial?.currency ?? currency)}
          {formatAmountDisplay(amountRaw)}
        </Text>
      </View>

      <AmountKeypad onKey={onKey} />

      <View>
        <SectionLabel>Category</SectionLabel>
        <CategoryGrid categories={categories} selectedId={categoryId} onSelect={setCategoryId} />
      </View>

      <View>
        <SectionLabel>Date</SectionLabel>
        <View className="flex-row flex-wrap gap-2">
          <Chip
            label="Today"
            selected={dateKey === todayKey}
            onPress={() => setDateKey(todayKey)}
          />
          <Chip
            label="Yesterday"
            selected={dateKey === yesterdayKey}
            onPress={() => setDateKey(yesterdayKey)}
          />
          <Chip
            label={isCustomDate ? formatDayLabel(dateKey, now) : 'Pick a date…'}
            selected={isCustomDate}
            onPress={openDatePicker}
          />
        </View>
        {Platform.OS === 'ios' && showIosPicker ? (
          <DateTimePicker
            value={dateFromKey(dateKey)}
            mode="date"
            display="inline"
            maximumDate={now}
            themeVariant={scheme}
            accentColor={palette.primary}
            onChange={(_event, date) => {
              if (date) {
                setDateKey(toLocalDateKey(date));
                setShowIosPicker(false);
              }
            }}
          />
        ) : null}
      </View>

      <View>
        <SectionLabel>Paid with</SectionLabel>
        <View className="flex-row flex-wrap gap-2">
          {PAYMENT_METHODS.map(method => (
            <Chip
              key={method.id}
              label={method.label}
              selected={paymentMethod === method.id}
              onPress={() =>
                setPaymentMethod(current => (current === method.id ? null : method.id))
              }
            />
          ))}
        </View>
      </View>

      <View className="gap-3">
        <SectionLabel>Details (optional)</SectionLabel>
        <TextInput
          value={merchant}
          onChangeText={setMerchant}
          accessibilityLabel="Where (merchant)"
          placeholder="Where? e.g. Swiggy"
          placeholderTextColor={palette.muted}
          maxLength={MERCHANT_MAX_LENGTH}
          returnKeyType="next"
          className="rounded-2xl border border-border bg-surface px-4 py-3 text-base text-foreground"
        />
        <TextInput
          value={note}
          onChangeText={setNote}
          accessibilityLabel="Note"
          placeholder="Note"
          placeholderTextColor={palette.muted}
          maxLength={NOTE_MAX_LENGTH}
          multiline
          className="min-h-[72px] rounded-2xl border border-border bg-surface px-4 py-3 text-base text-foreground"
        />
      </View>

      <Button
        label={submitting ? 'Saving…' : submitLabel}
        disabled={!canSubmit}
        accessibilityState={{ disabled: !canSubmit }}
        onPress={submit}
        className={canSubmit ? undefined : 'opacity-40'}
      />
    </View>
  );
}
