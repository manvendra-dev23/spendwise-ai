import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Home: undefined;
  Transactions: undefined;
  /** Placeholder route: the centre mic button opens the AddVoice modal instead. */
  Mic: undefined;
  Insights: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList>;
  /** `resumeTranscript`: finish a capture interrupted by an app kill. */
  AddVoice: { resumeTranscript?: string } | undefined;
  /** With `expenseId` the form edits that expense; without it, it adds a new one. */
  AddManual: { expenseId?: string } | undefined;
  ExpenseDetail: { id: string };
  Budgets: undefined;
};

// Makes useNavigation()/navigation.navigate() type-checked everywhere without generics.
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
