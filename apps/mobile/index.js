/**
 * @format
 */

// Must be first: polyfills crypto.getRandomValues (used for UUID v7 ids).
import 'react-native-get-random-values';
// Before App (and therefore NativeWind) loads, so its startup warning is filtered.
import './src/lib/devWarnings';
import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => App);
