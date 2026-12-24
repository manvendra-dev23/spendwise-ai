import React from 'react';
import { Text } from 'react-native';
import { formatMoney } from '../../lib/money';
import { fontScaleCap, tabularNums } from '../typography';

interface AmountProps {
  amountMinor: number;
  currency?: string;
  /** Tailwind classes for the number (size, weight, colour). */
  className?: string;
  /** Tailwind classes for the currency symbol; defaults to smaller and muted. */
  symbolClassName?: string;
  prefix?: string;
}

/**
 * A money amount with a quieter currency symbol: "₹" small and muted, the
 * number large. Used for hero amounts, where the full-size symbol competes with
 * the digits.
 */
export function Amount({
  amountMinor,
  currency = 'INR',
  className = 'text-4xl font-bold text-foreground',
  symbolClassName = 'text-2xl font-semibold text-muted',
  prefix = '',
}: AmountProps) {
  const formatted = formatMoney(amountMinor, { currency });
  const match = /^(-?)([^\d-]*)(.*)$/.exec(formatted);
  const [, sign = '', symbol = '', digits = formatted] = match ?? [];
  return (
    // One line, always: a wrapped amount ("₹5," / "307") is easy to misread.
    // It grows with the system text size up to a cap, then shrinks to fit.
    <Text
      className={className}
      style={tabularNums}
      accessibilityLabel={`${prefix}${formatted}`}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.5}
      maxFontSizeMultiplier={fontScaleCap.hero}
    >
      {prefix}
      {sign}
      <Text className={symbolClassName}>{symbol.trim()}</Text>
      {digits}
    </Text>
  );
}
