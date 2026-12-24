import {
  Car,
  Clapperboard,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Lightbulb,
  type LucideIcon,
  Package,
  Plane,
  Scissors,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Utensils,
  Wallet,
} from 'lucide-react-native';
import type { Scheme } from '../../ui/theme/palette';

interface Visual {
  Icon: LucideIcon;
  light: string;
  dark: string;
}

/**
 * How built-in categories look: a line icon and a hue tuned per theme (deeper on
 * light paper, lighter on dark). Kept in the app, not the database, so the look
 * can change without a migration. Hues are spread around the wheel so the donut
 * stays readable, and none is pure red (that means "over budget").
 */
const VISUALS: Record<string, Visual> = {
  food: { Icon: Utensils, light: '#C46A1E', dark: '#E59A55' },
  groceries: { Icon: ShoppingCart, light: '#5E8C2E', dark: '#93BF5E' },
  transport: { Icon: Car, light: '#2F6F9F', dark: '#6FA6D1' },
  shopping: { Icon: ShoppingBag, light: '#A94A72', dark: '#D9809F' },
  bills: { Icon: Lightbulb, light: '#A07C12', dark: '#D4B04A' },
  rent: { Icon: House, light: '#7D5A3F', dark: '#B08B6B' },
  entertainment: { Icon: Clapperboard, light: '#6B4FA0', dark: '#A08BD0' },
  health: { Icon: HeartPulse, light: '#2E8A7E', dark: '#5FBFB1' },
  education: { Icon: GraduationCap, light: '#3F5BA8', dark: '#7F98DA' },
  travel: { Icon: Plane, light: '#1F7FA6', dark: '#5DB5D6' },
  personal: { Icon: Scissors, light: '#975A87', dark: '#C98CB8' },
  gifts: { Icon: Gift, light: '#BC553A', dark: '#E3876C' },
  investments: { Icon: TrendingUp, light: '#3D7D4F', dark: '#6FB383' },
  income: { Icon: Wallet, light: '#2F7D55', dark: '#5FC08A' },
  other: { Icon: Package, light: '#767B74', dark: '#A4A9A2' },
};

/** Icon and colour for a category; unknown (future custom) ones fall back to their stored colour. */
export function categoryVisual(
  categoryId: string | undefined,
  scheme: Scheme,
  fallbackColor?: string,
): { Icon: LucideIcon; color: string } {
  const visual = categoryId ? VISUALS[categoryId] : undefined;
  if (!visual)
    return { Icon: Package, color: fallbackColor ?? (scheme === 'dark' ? '#A4A9A2' : '#767B74') };
  return { Icon: visual.Icon, color: visual[scheme] };
}
