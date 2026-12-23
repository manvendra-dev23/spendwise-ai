import React from 'react';
import { Pressable, Text, type PressableProps } from 'react-native';

type Variant = 'primary' | 'secondary' | 'danger';

const containerClass: Record<Variant, string> = {
  primary: 'bg-primary',
  secondary: 'bg-surface-muted border border-border',
  danger: 'border border-danger/40 bg-danger/10',
};

const labelClass: Record<Variant, string> = {
  primary: 'text-primary-foreground',
  secondary: 'text-foreground',
  danger: 'text-danger',
};

interface ButtonProps extends Omit<PressableProps, 'children'> {
  label: string;
  variant?: Variant;
  className?: string;
}

export function Button({ label, variant = 'primary', className, ...props }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      className={`items-center rounded-2xl px-5 py-4 active:opacity-80 ${containerClass[variant]} ${
        className ?? ''
      }`}
      {...props}
    >
      <Text className={`text-base font-semibold ${labelClass[variant]}`}>{label}</Text>
    </Pressable>
  );
}
