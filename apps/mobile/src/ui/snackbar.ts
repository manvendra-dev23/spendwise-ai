import { create } from 'zustand';

export interface SnackbarMessage {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface SnackbarState {
  current: SnackbarMessage | null;
  show: (message: Omit<SnackbarMessage, 'id'>) => void;
  hide: (id?: number) => void;
}

let nextId = 1;

/** Global snackbar (e.g. "Expense deleted · Undo"); rendered once by <SnackbarHost/>. */
export const useSnackbar = create<SnackbarState>()(set => ({
  current: null,
  show: message => set({ current: { ...message, id: nextId++ } }),
  hide: id =>
    set(state => (id === undefined || state.current?.id === id ? { current: null } : state)),
}));
