import React from 'react';
import { EmptyState, Screen } from '../ui';

export function AddManualScreen() {
  return (
    <Screen withTopInset={false}>
      <EmptyState
        emoji="⌨️"
        title="Manual entry"
        body="Amount keypad, category grid and date picker arrive in Phase 1."
      />
    </Screen>
  );
}
