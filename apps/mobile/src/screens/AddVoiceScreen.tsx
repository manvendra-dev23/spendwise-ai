import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MicOff } from 'lucide-react-native';
import { useCategories, useCreateExpenses, useDeleteExpenses } from '../features/expenses/hooks';
import { DraftCard } from '../features/voice/components/DraftCard';
import { HoldToTalkButton } from '../features/voice/components/HoldToTalkButton';
import { draftToInput } from '../features/voice/drafts';
import { haptics } from '../features/voice/haptics';
import { useVoiceCapture } from '../features/voice/useVoiceCapture';
import { formatMoney } from '../lib/money';
import type { RootStackParamList } from '../navigation/types';
import { Button, Card, Screen, useSnackbar, useTheme } from '../ui';

type Props = NativeStackScreenProps<RootStackParamList, 'AddVoice'>;

const EXAMPLES = ['“450 on lunch at Swiggy”', '“Uber 230 yesterday”', '“200 petrol aur 50 chai”'];

export function AddVoiceScreen({ navigation }: Props) {
  const voice = useVoiceCapture();
  const { state, permission } = voice;
  const { categories } = useCategories();
  const createMany = useCreateExpenses();
  const deleteMany = useDeleteExpenses();
  const showSnackbar = useSnackbar(s => s.show);
  const typeInstead = () => navigation.replace('AddManual');

  if (permission === 'unsupported') {
    return (
      <Screen withTopInset={false}>
        <Message
          title="Voice isn’t available here"
          body="This device has no speech recognition service for English (India)."
        />
        <Button label="Type it instead" onPress={typeInstead} />
      </Screen>
    );
  }

  if (permission === 'blocked' && state.status === 'idle') {
    return (
      <Screen withTopInset={false}>
        <Message
          title="Microphone is turned off"
          body="Allow microphone (and speech recognition on iPhone) for SpendWise AI in Settings to log expenses by voice."
        />
        <Button label="Open Settings" onPress={voice.openSettings} />
        <Button label="Type it instead" variant="secondary" onPress={typeInstead} />
      </Screen>
    );
  }

  if (state.status === 'review') {
    const save = async () => {
      const now = new Date();
      const inputs = state.drafts.map(draft =>
        draftToInput(draft, { transcript: state.transcript, origin: state.origin, now }),
      );
      try {
        const created = await createMany.mutateAsync(inputs);
        haptics.saved();
        navigation.goBack();
        const total = inputs.reduce((sum, input) => sum + input.amountMinor, 0);
        showSnackbar({
          message:
            created.length === 1
              ? `Saved ${formatMoney(total, { currency: inputs[0]?.currency })}`
              : `Saved ${created.length} expenses`,
          actionLabel: 'Undo',
          onAction: () => {
            deleteMany
              .mutateAsync(created.map(expense => expense.id))
              .catch(() => showSnackbar({ message: 'Couldn’t undo that' }));
          },
        });
      } catch {
        haptics.problem();
        showSnackbar({ message: 'Couldn’t save. Please try again.' });
      }
    };

    return (
      <Screen withTopInset={false}>
        <Text className="text-sm text-muted">You said</Text>
        <Text className="-mt-2 text-lg italic text-foreground">“{state.transcript}”</Text>
        {state.notice ? (
          <Card className="border-warning/40 bg-warning/10 p-4">
            <Text className="text-sm text-foreground">{state.notice}</Text>
          </Card>
        ) : null}
        {state.drafts.map(draft => (
          <DraftCard
            key={draft.key}
            draft={draft}
            categories={categories}
            forceReview={state.origin === 'local'}
            onChange={patch => voice.dispatch({ type: 'UPDATE_DRAFT', key: draft.key, patch })}
            onRemove={() => voice.dispatch({ type: 'REMOVE_DRAFT', key: draft.key })}
          />
        ))}
        <Button
          label={
            createMany.isPending
              ? 'Saving…'
              : state.drafts.length === 1
              ? 'Save expense'
              : `Save ${state.drafts.length} expenses`
          }
          disabled={createMany.isPending}
          onPress={save}
        />
        <Button label="Try again" variant="secondary" onPress={voice.reset} />
      </Screen>
    );
  }

  const listening = state.status === 'listening' || state.status === 'starting';
  const processing = state.status === 'processing';
  const transcript = 'transcript' in state ? state.transcript : null;

  return (
    <Screen withTopInset={false}>
      <View className="items-center pt-4">
        <HoldToTalkButton
          listening={listening}
          disabled={processing || permission === 'checking'}
          volume={voice.volume}
          onStart={voice.start}
          onStop={voice.stop}
        />

        <Text className="mt-4 text-xl font-semibold text-foreground">
          {processing
            ? 'Understanding…'
            : listening
            ? 'Listening… release when done'
            : state.status === 'error'
            ? 'Let’s try that again'
            : 'Hold to talk'}
        </Text>

        <View className="mt-3 min-h-16 w-full items-center px-2">
          {processing ? <ActivityIndicator className="mb-2" /> : null}
          {transcript ? (
            <Text accessibilityLiveRegion="polite" className="text-center text-lg text-foreground">
              “{transcript}”
            </Text>
          ) : state.status === 'idle' ? (
            <>
              {permission === 'undetermined' ? (
                <Text className="mb-2 text-center text-base text-muted">
                  We’ll ask for the microphone the first time. It only listens while you hold the
                  button.
                </Text>
              ) : null}
              {EXAMPLES.map(example => (
                <Text key={example} className="text-center text-base text-muted">
                  {example}
                </Text>
              ))}
            </>
          ) : null}
          {state.status === 'error' ? (
            <Text className="mt-2 text-center text-base text-danger">{state.problem.message}</Text>
          ) : null}
        </View>
      </View>

      <Button label="Type it instead" variant="secondary" onPress={typeInstead} />
    </Screen>
  );
}

function Message({ title, body }: { title: string; body: string }) {
  const { palette } = useTheme();
  return (
    <View className="items-center py-8">
      <View className="h-20 w-20 items-center justify-center rounded-full bg-surface-muted">
        <MicOff color={palette.muted} size={36} />
      </View>
      <Text className="mt-6 text-center text-xl font-semibold text-foreground">{title}</Text>
      <Text className="mt-2 text-center text-base text-muted">{body}</Text>
    </View>
  );
}
