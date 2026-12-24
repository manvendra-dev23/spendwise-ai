import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useBudgetStatuses, useRemoveBudget, useSetBudget } from '../features/budgets/hooks';
import { BudgetEditor } from '../features/budgets/components/BudgetEditor';
import { levelColor } from '../features/budgets/levelColor';
import type { BudgetStatus } from '../features/budgets/status';
import { CategoryIcon } from '../features/expenses/components/CategoryIcon';
import { useCategories } from '../features/expenses/hooks';
import { useSettingsStore } from '../features/settings/store';
import { toMonthKey } from '../lib/dates';
import { requestNotificationPermission } from '../services/notifications';
import { formatMoney } from '../lib/money';
import {
  Card,
  fontScaleCap,
  ProgressRing,
  Screen,
  SectionLabel,
  Skeleton,
  useSnackbar,
  useTheme,
} from '../ui';

/** Which budget the editor is open for: a category id, null for overall, undefined = closed. */
type Editing = string | null | undefined;

export function BudgetsScreen() {
  const { palette } = useTheme();
  const currency = useSettingsStore(state => state.currency);
  const monthKey = toMonthKey(new Date());
  const loadedStatuses = useBudgetStatuses(monthKey);
  const statuses = loadedStatuses ?? [];
  const { categories, byId } = useCategories();
  const setBudget = useSetBudget();
  const removeBudget = useRemoveBudget();
  const showSnackbar = useSnackbar(state => state.show);
  const budgetAlerts = useSettingsStore(state => state.budgetAlerts);
  const [editing, setEditing] = useState<Editing>(undefined);

  const overall = statuses.find(s => s.budget.categoryId === null);
  const categoryStatuses = statuses.filter(s => s.budget.categoryId !== null);
  const withBudget = new Set(categoryStatuses.map(s => s.budget.categoryId));
  const available = categories.filter(c => c.id !== 'income' && !withBudget.has(c.id));
  const editingStatus = statuses.find(s => s.budget.categoryId === editing);
  const editingName =
    editing === null
      ? 'Monthly budget'
      : editing
      ? `${byId.get(editing)?.name ?? editing} budget`
      : '';

  const save = (limitMinor: number) => {
    if (editing === undefined) return;
    setBudget.mutate(
      { categoryId: editing, limitMinor, currency },
      { onError: () => showSnackbar({ message: 'Couldn’t save the budget' }) },
    );
    setEditing(undefined);
    // Budget alerts are on by default; ask for permission when it first matters
    // (the OS only shows the prompt once, later calls just return the answer).
    if (budgetAlerts) requestNotificationPermission().catch(() => {});
  };

  return (
    <Screen withTopInset={false}>
      <Card className="items-center gap-3 py-6">
        {!loadedStatuses ? (
          <>
            <Skeleton className="h-[140px] w-[140px] rounded-full" />
            <Skeleton className="h-4 w-40" />
          </>
        ) : overall ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Monthly budget, ${describe(overall, currency)}`}
            onPress={() => setEditing(null)}
            className="items-center gap-3"
          >
            <ProgressRing
              progress={overall.ratio}
              color={levelColor(overall.level, palette)}
              trackColor={palette['surface-muted']}
              size={140}
              strokeWidth={14}
            >
              <Text
                maxFontSizeMultiplier={fontScaleCap.inShape}
                className="text-2xl font-bold text-foreground"
              >
                {Math.round(overall.ratio * 100)}%
              </Text>
              <Text maxFontSizeMultiplier={fontScaleCap.inShape} className="text-xs text-muted">
                used
              </Text>
            </ProgressRing>
            <Text className="text-base text-foreground">{describe(overall, currency)}</Text>
            <Text className="text-sm text-primary">Edit monthly budget</Text>
          </Pressable>
        ) : (
          <>
            <Text className="text-center text-[15px] leading-6 text-muted">
              Set one monthly limit for everything, and optionally per category. You’ll get a
              heads-up at 80% and when it’s used up.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setEditing(null)}
              className="rounded-xl bg-primary px-5 py-3 active:opacity-80"
            >
              <Text className="font-semibold text-primary-foreground">Set monthly budget</Text>
            </Pressable>
          </>
        )}
      </Card>

      {categoryStatuses.length > 0 ? (
        <Card className="gap-4">
          <SectionLabel>By category</SectionLabel>
          {categoryStatuses.map(status => {
            const category = byId.get(status.budget.categoryId ?? '');
            return (
              <Pressable
                key={status.budget.id}
                accessibilityRole="button"
                accessibilityLabel={`${category?.name} budget, ${describe(status, currency)}`}
                onPress={() => setEditing(status.budget.categoryId)}
                className="gap-2 active:opacity-70"
              >
                <View className="flex-row items-center gap-3">
                  <CategoryIcon category={category} size={32} />
                  <Text className="flex-1 text-[15px] text-foreground">{category?.name}</Text>
                  <Text className="text-sm text-muted">
                    {formatMoney(status.spentMinor, { currency })} /{' '}
                    {formatMoney(status.budget.limitMinor, { currency })}
                  </Text>
                </View>
                <View className="ml-11 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                  <View
                    className="h-1.5 rounded-full"
                    style={{
                      width: `${Math.min(Math.max(status.ratio * 100, 2), 100)}%`,
                      backgroundColor: levelColor(status.level, palette),
                    }}
                  />
                </View>
              </Pressable>
            );
          })}
        </Card>
      ) : null}

      {available.length > 0 ? (
        <Card className="gap-3">
          <SectionLabel>Add a category budget</SectionLabel>
          <View className="flex-row flex-wrap gap-2">
            {available.map(category => (
              <Pressable
                key={category.id}
                accessibilityRole="button"
                accessibilityLabel={`Add ${category.name} budget`}
                onPress={() => setEditing(category.id)}
                className="flex-row items-center gap-2 rounded-full border border-border bg-surface py-1.5 pl-1.5 pr-3.5 active:opacity-70"
              >
                <CategoryIcon category={category} size={24} />
                <Text className="text-sm text-foreground">{category.name}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}

      <BudgetEditor
        visible={editing !== undefined}
        title={editingName}
        currency={currency}
        initialMinor={editingStatus?.budget.limitMinor ?? null}
        onSave={save}
        onRemove={
          editingStatus
            ? () => {
                removeBudget.mutate(editing ?? null);
                setEditing(undefined);
              }
            : undefined
        }
        onClose={() => setEditing(undefined)}
      />
    </Screen>
  );
}

function describe(status: BudgetStatus, currency: string): string {
  const limit = formatMoney(status.budget.limitMinor, { currency });
  return status.remainingMinor >= 0
    ? `${formatMoney(status.remainingMinor, { currency })} left of ${limit}`
    : `${formatMoney(-status.remainingMinor, { currency })} over ${limit}`;
}
