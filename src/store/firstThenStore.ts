import type { PilotPicture } from '../data/pilotPictures';
import { create } from 'zustand';

export interface FirstThenToken {
  pilot?: PilotPicture;
  pictureId?: string;
  picture?: string;
  emoji: string;
  label: string;
  language: string;
  phrase: string;
  imageUrl: string | null;
}

export type FirstThenSlot = 'first' | 'then';

interface FirstThenState {
  mode: boolean;
  firstSlot: FirstThenToken | null;
  thenSlot: FirstThenToken | null;
  activeSlot: FirstThenSlot;
  lastFilled: FirstThenSlot | null;

  toggleMode: () => void;
  setMode: (on: boolean) => void;
  fillActive: (token: FirstThenToken) => { filled: FirstThenSlot; bothFilled: boolean };
  clearSlot: (slot: FirstThenSlot) => void;
  clearLast: () => void;
  clearBoth: () => void;
  setActiveSlot: (slot: FirstThenSlot) => void;
}

const emptyPair = {
  firstSlot: null, thenSlot: null, activeSlot: 'first' as const, lastFilled: null,
};

export const useFirstThenStore = create<FirstThenState>((set, get) => ({
  mode: false,
  ...emptyPair,
  toggleMode: () => get().setMode(!get().mode),
  setMode: mode => set({ mode, ...emptyPair }),

  fillActive: token => {
    const { activeSlot, firstSlot, thenSlot } = get();
    const first = activeSlot === 'first';
    const bothFilled = Boolean(first ? thenSlot : firstSlot);
    set({
      firstSlot: first ? token : firstSlot,
      thenSlot: first ? thenSlot : token,
      activeSlot: bothFilled ? activeSlot : first ? 'then' : 'first',
      lastFilled: activeSlot,
    });
    return { filled: activeSlot, bothFilled };
  },

  clearSlot: slot => set(s => ({
    firstSlot: slot === 'first' ? null : s.firstSlot,
    thenSlot: slot === 'then' ? null : s.thenSlot,
    lastFilled: slot === 'first' ? (s.thenSlot && 'then') : (s.firstSlot && 'first'),
    activeSlot: slot,
  })),
  clearLast: () => {
    const { lastFilled, clearSlot } = get();
    if (lastFilled) clearSlot(lastFilled);
  },
  clearBoth: () => set(emptyPair),
  setActiveSlot: activeSlot => set({ activeSlot }),
}));
