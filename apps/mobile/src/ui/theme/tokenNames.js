/**
 * Colour token names. Plain CommonJS because tailwind.config.js (Node) needs it too.
 * Values live in palette.ts.
 */
const colorTokenNames = /** @type {const} */ ([
  'background',
  'surface',
  'surface-muted',
  'border',
  'foreground',
  'muted',
  'primary',
  'primary-foreground',
  'success',
  'warning',
  'danger',
]);

module.exports = { colorTokenNames };
