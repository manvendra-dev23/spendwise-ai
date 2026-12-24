import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { createQueryClient } from '../../lib/queryClient';
import { ErrorBoundary } from '../../ui/components/ErrorBoundary';
import { ScreenErrorBoundary } from '../ScreenErrorBoundary';

// jest.mock is hoisted above the imports, so ScreenErrorBoundary gets the mock.
// The real fallback uses NativeWind + theme; these tests are about the behaviour.
jest.mock('../../ui', () => {
  const { Text: RNText } = jest.requireActual('react-native');
  const actual = jest.requireActual('../../ui/components/ErrorBoundary');
  return {
    ErrorBoundary: actual.ErrorBoundary,
    ErrorState: ({ onRetry }: { onRetry: () => void }) => (
      <RNText testID="retry" onPress={onRetry}>
        Something went wrong
      </RNText>
    ),
  };
});

const texts = (renderer: ReactTestRenderer) =>
  renderer.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));

/** TanStack Query notifies on a setTimeout(0); let it (and the re-render) happen. */
const settle = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 0)));

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => jest.restoreAllMocks());

describe('ErrorBoundary', () => {
  it('shows the fallback for a render error and renders the children again on retry', () => {
    let shouldThrow = true;
    const Flaky = () => {
      if (shouldThrow) throw new Error('boom');
      return <Text>content</Text>;
    };
    const onReset = jest.fn();
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(
        <ErrorBoundary
          onReset={onReset}
          fallback={retry => (
            <Text testID="retry" onPress={retry}>
              fallback
            </Text>
          )}
        >
          <Flaky />
        </ErrorBoundary>,
      );
    });
    expect(texts(renderer)).toEqual(['fallback']);

    shouldThrow = false;
    act(() => renderer.root.findByProps({ testID: 'retry' }).props.onPress());
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(texts(renderer)).toEqual(['content']);
  });
});

describe('ScreenErrorBoundary + query defaults', () => {
  it('a failed query shows "Try again" (not an empty list), and retry fetches again', async () => {
    const queryFn = jest
      .fn<Promise<string[]>, []>()
      .mockRejectedValueOnce(new Error('SQLITE_BUSY'))
      .mockResolvedValue(['Lunch']);
    const Expenses = () => {
      const { data = [] } = useQuery({ queryKey: ['expenses'], queryFn });
      return <Text>{data.length === 0 ? 'Nothing this month' : data.join(',')}</Text>;
    };
    const client = createQueryClient();
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(
        <QueryClientProvider client={client}>
          <ScreenErrorBoundary>
            <Expenses />
          </ScreenErrorBoundary>
        </QueryClientProvider>,
      );
    });
    await settle();
    expect(texts(renderer)).toEqual(['Something went wrong']);

    await act(async () => renderer.root.findByProps({ testID: 'retry' }).props.onPress());
    await settle();
    expect(queryFn).toHaveBeenCalledTimes(2);
    expect(texts(renderer)).toEqual(['Lunch']);
    act(() => renderer.unmount());
    client.clear(); // drops the cache's garbage-collection timers so Jest can exit
  });
});
