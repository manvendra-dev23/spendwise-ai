import { LogBox } from 'react-native';

/**
 * Known, harmless dev-only warnings from dependencies. Keep this list short and
 * explain every entry; never hide warnings from our own code.
 *
 * - ImageBackground: NativeWind v4's react-native-css-interop registers every core
 *   component at startup, including ImageBackground (deprecated in RN 0.89). We
 *   don't use it. Remove once NativeWind stops touching it (v5).
 */
LogBox.ignoreLogs(['ImageBackground is deprecated']);
