import React from 'react';
import { Pressable, Text, type PressableProps } from 'react-native';

type Variant = 'primary' | 'secondary' | 'danger';

const containerClass: Record<Variant, string> = {
  primary: 'bg-primary',
  secondary: 'bg-surface border border-border',
  danger: 'bg-transparent',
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
      // Pressable reports `disabled` to screen readers itself; this shows it.
      className={`items-center rounded-xl px-5 py-3.5 active:opacity-80 ${
        containerClass[variant]
      } ${props.disabled ? 'opacity-50' : ''} ${className ?? ''}`}
      {...props}
    >
      <Text className={`text-base font-semibold ${labelClass[variant]}`}>{label}</Text>
    </Pressable>
  );
}
