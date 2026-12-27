module.exports = {
  preset: '@react-native/jest-preset',
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/', '/vendor/'],
  // Fastlane's gems (bundle install) live in vendor/bundle.
  modulePathIgnorePatterns: ['<rootDir>/vendor/'],
  // The preset only transforms react-native itself. NativeWind's JSX runtime
  // (react-native-css-interop) ships JSX in dist, so component tests (.tsx)
  // need it transformed too.
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|react-native-css-interop|nativewind)[\\\\/])',
  ],
};
