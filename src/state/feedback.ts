import { createStore } from '@/state/create-store';

/** A question or message in the app's own dialog (components/ui/feedback.tsx draws it). */
export type Dialog = {
  title: string;
  message: string;
  confirmLabel: string;
  /** Left out for a plain message, which has only the one button. */
  cancelLabel?: string;
  danger?: boolean;
  answer: (confirmed: boolean) => void;
};
export const dialogStore = createStore<Dialog | null>(null);

/** Opens a dialog and resolves with the answer; one already open is answered "no". */
export function askDialog(dialog: Omit<Dialog, 'answer'>): Promise<boolean> {
  dialogStore.get()?.answer(false);
  return new Promise((resolve) => {
    dialogStore.set({
      ...dialog,
      answer: (confirmed) => {
        dialogStore.set(null);
        resolve(confirmed);
      },
    });
  });
}

/** A line that says what just happened and leaves by itself, with one way to act on it (Undo). */
export type Toast = { id: number; text: string; action?: { label: string; onPress: () => void } };
export const toastStore = createStore<Toast | null>(null);

let lastToast = 0;
export function showToast(text: string, action?: Toast['action']) {
  toastStore.set({ id: ++lastToast, text, action });
}
