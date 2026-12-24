import { colorTokenNames } from '../tokenNames';
import { hexToRgbChannels, palettes, toCssVariables } from '../palette';

describe('palette', () => {
  it('defines every token in both light and dark', () => {
    for (const scheme of ['light', 'dark'] as const) {
      expect(Object.keys(palettes[scheme]).sort()).toEqual([...colorTokenNames].sort());
    }
  });

  it('converts hex to the rgb channel format Tailwind expects', () => {
    expect(hexToRgbChannels('#7C6CF2')).toBe('124 108 242');
    expect(() => hexToRgbChannels('red')).toThrow();
  });

  it('produces one CSS variable per token', () => {
    const cssVars = toCssVariables(palettes.dark);
    expect(cssVars['--color-background']).toBe('18 20 18'); // #121412
    expect(Object.keys(cssVars)).toHaveLength(colorTokenNames.length);
  });
});
