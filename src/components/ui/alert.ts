import { Alert, Platform } from 'react-native';

import { askDialog } from '@/state/feedback';

/**
 * Shows a message: the phone's own alert on native, the app's dialog on the website (`Alert.alert` does nothing
 * under react-native-web, and the browser's own box freezes the page and is titled with the site's address).
 */
export function showAlert(title: string, message: string) {
  if (Platform.OS === 'web') {
    void askDialog({ title, message, confirmLabel: 'OK' });
    return;
  }
  Alert.alert(title, message);
}

/** Asks a yes/no question. Resolves true when confirmed. `danger` marks an answer that deletes something. */
export function confirmAction(title: string, message: string, confirmLabel = 'OK', danger = false): Promise<boolean> {
  if (Platform.OS === 'web') return askDialog({ title, message, confirmLabel, cancelLabel: 'Cancel', danger });
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: danger ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });
}
