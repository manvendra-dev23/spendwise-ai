/**
 * Generates the app icon (iOS + Android) and brand SVGs from one definition.
 *   pnpm --filter @spendwise/mobile brand
 * The splash screen comes from assets/brand/logo.svg via react-native-bootsplash's
 * CLI (see the "splash" script). Re-run both after changing the mark or colours.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const GREEN = '#1E6B4E';
const WHITE = '#FFFFFF';

/** Speech bubble with a rupee sign, in a 1024 box, scaled around (cx, cy). */
function mark(bubble, rupee, scale, cy = 512) {
  return `<g transform="translate(512 ${cy}) scale(${scale}) translate(-512 -530)">
  <path d="M362 232 H662 A150 150 0 0 1 812 382 V562 A150 150 0 0 1 662 712 H470 L318 828 L340 712 A150 150 0 0 1 212 562 V382 A150 150 0 0 1 362 232 Z" fill="${bubble}"/>
  <g fill="none" stroke="${rupee}" stroke-width="54" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 -22)">
    <path d="M392 360 H632"/><path d="M392 446 H632"/>
    <path d="M392 360 H468 C560 360 560 530 468 530 H410 L600 664"/>
  </g>
</g>`;
}
const svg = (body, background) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${
    background ? `<rect width="1024" height="1024" fill="${background}"/>` : ''
  }${body}</svg>\n`;

const icon = svg(mark(WHITE, GREEN, 0.92), GREEN);
// Android adaptive icons: the launcher masks to a shape and only the central
// ~61% is always visible, so the foreground mark is smaller.
const foreground = svg(mark(WHITE, GREEN, 0.68));
const monochrome = svg(mark('#000000', '#FFFFFF', 0.68)); // Android 13 themed icon
const logo = svg(mark(GREEN, WHITE, 1));

const render = (source, size, file, round = false) => {
  let image = sharp(Buffer.from(source)).resize(size, size);
  if (round) {
    const mask = Buffer.from(
      `<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`,
    );
    image = image.composite([{ input: mask, blend: 'dest-in' }]);
  }
  return image.png().toFile(file);
};

async function main() {
  const brand = path.join(root, 'assets/brand');
  await mkdir(brand, { recursive: true });
  await writeFile(path.join(brand, 'icon.svg'), icon);
  await writeFile(path.join(brand, 'icon-foreground.svg'), foreground);
  await writeFile(path.join(brand, 'icon-monochrome.svg'), monochrome);
  await writeFile(path.join(brand, 'logo.svg'), logo);

  // iOS: one 1024 image; Xcode derives every size. No transparency allowed.
  const iosSet = path.join(root, 'ios/SpendWiseAI/Images.xcassets/AppIcon.appiconset');
  await render(icon, 1024, path.join(iosSet, 'icon-1024.png'));
  await writeFile(
    path.join(iosSet, 'Contents.json'),
    `${JSON.stringify(
      {
        images: [{ filename: 'icon-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }],
        info: { author: 'xcode', version: 1 },
      },
      null,
      2,
    )}\n`,
  );

  // Android: legacy square/round icons + adaptive layers per density.
  const res = path.join(root, 'android/app/src/main/res');
  const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [density, factor] of Object.entries(densities)) {
    const dir = path.join(res, `mipmap-${density}`);
    await mkdir(dir, { recursive: true });
    await render(icon, 48 * factor, path.join(dir, 'ic_launcher.png'));
    await render(icon, 48 * factor, path.join(dir, 'ic_launcher_round.png'), true);
    await render(foreground, 108 * factor, path.join(dir, 'ic_launcher_foreground.png'));
    await render(monochrome, 108 * factor, path.join(dir, 'ic_launcher_monochrome.png'));
  }
  const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`;
  const anydpi = path.join(res, 'mipmap-anydpi-v26');
  await mkdir(anydpi, { recursive: true });
  await writeFile(path.join(anydpi, 'ic_launcher.xml'), adaptive);
  await writeFile(path.join(anydpi, 'ic_launcher_round.xml'), adaptive);
  await mkdir(path.join(res, 'values'), { recursive: true });
  await writeFile(
    path.join(res, 'values/ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${GREEN}</color>\n</resources>\n`,
  );
  console.log('Brand assets generated.');
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
