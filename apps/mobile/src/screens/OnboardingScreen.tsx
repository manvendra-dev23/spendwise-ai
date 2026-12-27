import React, { useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mic, ShieldCheck, Smartphone, Target } from '../ui/icons';
import type { LucideIcon } from '../ui/icons';
import { CategoryIcon } from '../features/expenses/components/CategoryIcon';
import { useSettingsStore } from '../features/settings/store';
import { Button, tabularNums, useTheme } from '../ui';

interface Page {
  icon: LucideIcon;
  title: string;
  body: string;
  illustration?: React.ReactNode;
}

/** Page 1's example: one sentence becomes two expenses. */
function SpokenExample() {
  return (
    <View className="mt-8 w-full gap-2">
      <View className="self-start rounded-2xl rounded-bl-md bg-surface-muted px-4 py-3">
        <Text className="text-[15px] text-foreground">“450 on lunch at Swiggy and 80 on auto”</Text>
      </View>
      {[
        { id: 'food', name: 'Swiggy', sub: 'Food & Dining', amount: '₹450' },
        { id: 'transport', name: 'Auto', sub: 'Transport', amount: '₹80' },
      ].map(row => (
        <View
          key={row.id}
          className="flex-row items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5"
        >
          <CategoryIcon category={{ id: row.id, color: '' }} size={34} />
          <View className="flex-1">
            <Text className="text-[15px] font-medium text-foreground">{row.name}</Text>
            <Text className="text-[13px] text-muted">{row.sub}</Text>
          </View>
          <Text className="text-[15px] font-semibold text-foreground" style={tabularNums}>
            {row.amount}
          </Text>
        </View>
      ))}
    </View>
  );
}

const PAGES: Page[] = [
  {
    icon: Mic,
    title: 'Say it. It’s logged.',
    body: 'Talk the way you would to a friend. SpendWise picks out the amount, category, merchant and date.',
    illustration: <SpokenExample />,
  },
  {
    icon: Smartphone,
    title: 'Your data stays on your phone',
    body: 'No account, no sign-up. Everything is stored on this device and works without internet.',
  },
  {
    icon: Target,
    title: 'See where it goes',
    body: 'Charts by category and day, monthly budgets, and a heads-up before you overspend.',
  },
];

export function OnboardingScreen() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const completeOnboarding = useSettingsStore(state => state.completeOnboarding);
  const scroller = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const total = PAGES.length + 1; // + consent
  const onConsent = page === PAGES.length;

  const goTo = (index: number) => {
    scroller.current?.scrollTo({ x: index * width, animated: true });
    setPage(index);
  };
  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPage(Math.round(event.nativeEvent.contentOffset.x / width));

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}
    >
      <View className="h-10 flex-row items-center justify-end px-5">
        {!onConsent ? (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => goTo(PAGES.length)}>
            <Text className="text-[15px] font-medium text-muted">Skip</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        className="flex-1"
      >
        {PAGES.map(({ icon: Icon, title, body, illustration }) => (
          <View key={title} style={{ width }} className="justify-center px-8">
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
              <Icon size={26} color={palette.primary} />
            </View>
            <Text className="mt-6 text-[28px] font-bold leading-9 tracking-tight text-foreground">
              {title}
            </Text>
            <Text className="mt-3 text-[16px] leading-6 text-muted">{body}</Text>
            {illustration}
          </View>
        ))}

        <View style={{ width }} className="justify-center px-8">
          <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <ShieldCheck size={26} color={palette.primary} />
          </View>
          <Text className="mt-6 text-[28px] font-bold leading-9 tracking-tight text-foreground">
            Use AI to read your entries?
          </Text>
          <Text className="mt-3 text-[16px] leading-6 text-muted">
            For the best accuracy, the words you say are sent as text to our server and read by
            Google’s Gemini AI. Here’s exactly what that means:
          </Text>
          <View className="mt-5 gap-3">
            {[
              'Only the text of what you said, plus today’s date and your currency. Your voice recording never reaches our server.',
              'We don’t store or log it. Google may keep it to improve its AI, and people at Google may read it, so avoid saying things like account numbers.',
              'Your expenses themselves never leave your phone.',
              'Say no and entries are read on your phone instead (a bit less accurate). You can change this in Settings.',
              'Turning your voice into text is done separately by your phone’s built-in speech service (Apple or Google).',
            ].map(line => (
              <View key={line} className="flex-row gap-3">
                <View className="mt-2 h-1.5 w-1.5 rounded-full bg-primary" />
                <Text className="flex-1 text-[15px] leading-6 text-foreground">{line}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <View className="gap-4 px-6">
        <View className="flex-row justify-center gap-1.5" accessibilityElementsHidden>
          {Array.from({ length: total }, (_, index) => (
            <View
              key={index}
              className={`h-1.5 rounded-full ${
                index === page ? 'w-5 bg-primary' : 'w-1.5 bg-border'
              }`}
            />
          ))}
        </View>
        {onConsent ? (
          <View className="gap-1">
            <Button label="Allow AI" onPress={() => completeOnboarding(true)} />
            <Button
              label="Keep everything on my phone"
              variant="secondary"
              className="border-0 bg-transparent"
              onPress={() => completeOnboarding(false)}
            />
          </View>
        ) : (
          <Button label="Next" onPress={() => goTo(page + 1)} />
        )}
      </View>
    </View>
  );
}
