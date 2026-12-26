const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { withNativeWind } = require('nativewind/metro');
const { withSentryConfig } = require('@sentry/react-native/metro');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * Monorepo: pnpm hoists every dependency to the repo root, and workspace packages
 * (e.g. @spendwise/shared) live outside this folder, so Metro must watch the root.
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  watchFolders: [monorepoRoot],
  resolver: {
    // drizzle-kit migrations import .sql files (inlined by babel-plugin-inline-import).
    sourceExts: [...getDefaultConfig(projectRoot).resolver.sourceExts, 'sql'],
    nodeModulesPaths: [
      path.resolve(projectRoot, 'node_modules'),
      path.resolve(monorepoRoot, 'node_modules'),
    ],
  },
};

// Sentry adds a debug ID to each bundle and its source map, so uploaded maps
// match crashes from that exact build. No component annotation (it would put
// component names into touch breadcrumbs, which crashReporting.ts avoids).
module.exports = withSentryConfig(
  withNativeWind(mergeConfig(getDefaultConfig(projectRoot), config), { input: './global.css' }),
  { annotateReactComponents: false },
);
