import React from 'react';
import { EmptyState, Screen } from '../ui';

export function InsightsScreen() {
  return (
    <Screen title="Insights">
      <EmptyState
        emoji="📊"
        title="Charts unlock after a few expenses"
        body="See where your money goes by category, day and month."
      />
    </Screen>
  );
}
