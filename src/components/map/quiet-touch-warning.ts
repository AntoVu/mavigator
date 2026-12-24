import { Platform } from 'react-native';

/**
 * Development-only, web-only. Drops a known react-native-web message that Expo would otherwise show as an
 * error toast; every other error still shows. Production builds never log it.
 *
 * "Cannot find single active touch." on a pinch: Safari's touch identifiers are huge, and
 * react-native-web stores touches at `identifier % 20` (createResponderEvent.js), so two fingers can share
 * a slot; lifting one marks the other gone too. Only PanResponder reads that touch history, and nothing
 * here uses it.
 */
if (__DEV__ && Platform.OS === 'web') {
  const consoleError = console.error;
  console.error = (...args: unknown[]) => {
    if (args[0] !== 'Cannot find single active touch.') consoleError(...args);
  };
}
