import type { LinkingOptions } from '@react-navigation/native';
import type { RootStackParamList } from './types';

/**
 * Deep links (also used by the launcher/home-screen quick actions):
 *   spendwise://add/voice   spendwise://add/manual   spendwise://budgets
 *   spendwise://insights    spendwise://transactions
 * `initialRouteName` keeps the tabs underneath, so Back from a deep-linked
 * modal returns to Home instead of closing the app.
 */
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['spendwise://'],
  config: {
    initialRouteName: 'Tabs',
    screens: {
      Tabs: {
        screens: {
          Home: 'home',
          Transactions: 'transactions',
          Insights: 'insights',
          Settings: 'settings',
        },
      },
      AddVoice: 'add/voice',
      AddManual: 'add/manual',
      Budgets: 'budgets',
    },
  },
};

/** Path ("add/voice") → URL React Navigation understands. */
export const deepLink = (path: string) => `spendwise://${path}`;
