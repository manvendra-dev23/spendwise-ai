import { Platform } from 'react-native';
import { config } from '../../config';
import { uuidv7 } from '../../lib/id';
import { keychainDeviceStore } from './keychainDeviceStore';
import { createSpendwiseApi } from './spendwiseApi';

export const api = createSpendwiseApi({
  baseUrl: config.apiBaseUrl,
  store: keychainDeviceStore,
  platform: Platform.OS === 'ios' ? 'ios' : 'android',
  appVersion: config.appVersion,
  // The install id must be a UUID (validated server-side); v7 is one.
  newId: () => uuidv7(),
});

export { ApiClientError } from './errors';
export type { SpendwiseApi } from './spendwiseApi';
