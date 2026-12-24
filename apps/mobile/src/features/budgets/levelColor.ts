import type { Palette } from '../../ui/theme/palette';
import type { BudgetLevel } from './status';

/** Colour carries meaning: primary while fine, amber from 80%, red only when over. */
export const levelColor = (level: BudgetLevel, palette: Palette): string =>
  level === 'over' ? palette.danger : level === 'warning' ? palette.warning : palette.primary;
