import {
  HealthResponse,
  ParseRequest,
  ParseResponse,
  RegisterDeviceResponse,
} from '@spendwise/shared';
import { createApiClient, type ApiClientOptions } from './client';
import { createDeviceAuth, type DeviceStore } from './deviceAuth';

export interface SpendwiseApiDeps extends ApiClientOptions {
  store: DeviceStore;
  platform: 'ios' | 'android';
  appVersion: string;
  newId: () => string;
}

/** Typed endpoints. Screens and hooks use this, never fetch directly. */
export function createSpendwiseApi({
  store,
  platform,
  appVersion,
  newId,
  ...clientOptions
}: SpendwiseApiDeps) {
  const client = createApiClient(clientOptions);
  const auth = createDeviceAuth({
    store,
    newId,
    register: installId =>
      client.request('/v1/devices/register', {
        method: 'POST',
        body: { installId, platform, appVersion },
        schema: RegisterDeviceResponse,
      }),
  });

  return {
    health: () => client.request('/v1/health', { schema: HealthResponse }),
    parseExpense: (input: ParseRequest) =>
      client.request('/v1/parse-expense', {
        method: 'POST',
        body: input,
        schema: ParseResponse,
        auth,
      }),
  };
}

export type SpendwiseApi = ReturnType<typeof createSpendwiseApi>;
