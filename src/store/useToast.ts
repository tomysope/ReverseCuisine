import { create } from "zustand";

interface Toast {
  id: number;
  message: string;
  undo?: () => void;
}

interface ToastState {
  toast: Toast | null;
  show: (message: string, undo?: () => void) => void;
  dismiss: () => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useToast = create<ToastState>((set) => ({
  toast: null,
  show: (message, undo) => {
    clearTimeout(timer);
    set({ toast: { id: Date.now(), message, undo } });
    timer = setTimeout(() => set({ toast: null }), undo ? 5000 : 2500);
  },
  dismiss: () => set({ toast: null }),
}));

export const toast = (message: string, undo?: () => void) =>
  useToast.getState().show(message, undo);
