import { useEffect } from 'react';
import { showBudgetNotification } from '../../services/notifications';
import { toMonthKey } from '../../lib/dates';
import { useCategories } from '../expenses/hooks';
import { useSettingsStore } from '../settings/store';
import { budgetAlertText } from './alertCopy';
import { useBudgetStatuses } from './hooks';
import { sentAlerts } from './sentAlerts';
import { alertsToSend } from './status';

/**
 * Watches this month's budgets and notifies once when one reaches 80% and once
 * at 100%. It reacts to the data, not to a specific screen, so a manual entry, a
 * voice entry, an edit or an AI re-parse that moves money between categories all
 * count. Renders nothing.
 */
export function BudgetAlertsHost() {
  const enabled = useSettingsStore(state => state.budgetAlerts);
  const monthKey = toMonthKey(new Date());
  const statuses = useBudgetStatuses(monthKey);
  const { byId } = useCategories();

  useEffect(() => {
    if (!enabled || !statuses) return;
    const { alerts, markSent } = alertsToSend(statuses, monthKey, sentAlerts.get());
    if (alerts.length === 0) return;
    sentAlerts.add(monthKey, markSent);
    for (const alert of alerts) {
      const categoryId = alert.status.budget.categoryId;
      const label = categoryId ? byId.get(categoryId)?.name ?? null : null;
      showBudgetNotification(
        `budget-${alert.status.budget.id}`,
        budgetAlertText(alert, label),
      ).catch(() => {});
    }
  }, [enabled, statuses, monthKey, byId]);

  return null;
}
