import React from 'react';
import { EmptyState, Screen } from '../ui';

export function TransactionsScreen() {
  return (
    <Screen title="Transactions">
      <EmptyState
        emoji="🧾"
        title="No transactions yet"
        body="Everything you log by voice or by hand shows up here, grouped by day."
      />
    </Screen>
  );
}
