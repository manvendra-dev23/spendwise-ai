module.exports = {
  // `nativewind/babel` also adds the Reanimated/Worklets plugin (it must run last),
  // so it is NOT listed again here.
  presets: ['module:@react-native/babel-preset', 'nativewind/babel'],
  plugins: [
    // Zod 4 ships `export * as core from …`, which the RN preset doesn't transform.
    '@babel/plugin-transform-export-namespace-from',
    // Bundles drizzle-kit's .sql migration files into the app as strings.
    ['inline-import', { extensions: ['.sql'] }],
  ],
};
