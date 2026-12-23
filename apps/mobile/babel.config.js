module.exports = {
  // `nativewind/babel` also adds the Reanimated/Worklets plugin (it must run last),
  // so it is NOT listed again here.
  presets: ['module:@react-native/babel-preset', 'nativewind/babel'],
  // Zod 4 ships `export * as core from …`, which the RN preset doesn't transform.
  plugins: ['@babel/plugin-transform-export-namespace-from'],
};
