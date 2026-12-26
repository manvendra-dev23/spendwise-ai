/**
 * @format
 */

// Must be first: polyfills crypto.getRandomValues (used for UUID v7 ids).
import 'react-native-get-random-values';
// Before App (and therefore NativeWind) loads, so its startup warning is filtered.
import './src/lib/devWarnings';
import { AppRegistry } from 'react-native';
import { useSettingsStore } from './src/features/settings/store';
import { setCrashReporting } from './src/services/crashReporting';
import App from './App';
import { name as appName } from './app.json';

// As early as possible, so crashes during startup are reported too. Follows the
// Settings switch from then on.
setCrashReporting(useSettingsStore.getState().crashReports);
useSettingsStore.subscribe((state, previous) => {
  if (state.crashReports !== previous.crashReports) {
    setCrashReporting(state.crashReports);
  }
});

AppRegistry.registerComponent(appName, () => App);
