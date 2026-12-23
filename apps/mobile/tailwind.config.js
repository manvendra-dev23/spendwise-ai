const { colorTokenNames } = require('./src/ui/theme/tokenNames');

/**
 * Colours are CSS variables, set at the app root from src/ui/theme/palette.ts
 * (light/dark), so classNames like `bg-background text-foreground` follow the
 * system theme without writing `dark:` everywhere.
 */
const colors = Object.fromEntries(
  colorTokenNames.map(name => [name, `rgb(var(--color-${name}) / <alpha-value>)`]),
);

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors,
      borderRadius: {
        card: '20px',
      },
    },
  },
  plugins: [],
};
