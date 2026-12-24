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

/** WCAG 2.x relative luminance / contrast ratio. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe.each(['light', 'dark'] as const)('%s palette contrast (WCAG AA)', scheme => {
  const p = palettes[scheme];
  const textTokens = ['foreground', 'muted', 'primary', 'success', 'warning', 'danger'] as const;
  const backgrounds = ['background', 'surface', 'surface-muted'] as const;

  it.each(textTokens.flatMap(fg => backgrounds.map(bg => [fg, bg] as const)))(
    '%s text on %s is at least 4.5:1',
    (fg, bg) => {
      expect(contrast(p[fg], p[bg])).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('button text on primary is at least 4.5:1', () => {
    expect(contrast(p['primary-foreground'], p.primary)).toBeGreaterThanOrEqual(4.5);
  });
});
