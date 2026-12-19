import { create } from 'zustand';
import { db } from '../db';

export type CommunicationLevel = 'beginner' | 'intermediate' | 'advanced';

export interface UserProfile {
  firstName: string;
  lastName: string;
  preferredName: string;
  city: string;
  state: string;
  country: string;
  dateOfBirth: string;
  aboutMe: string;
  caregiverName: string;
  caregiverEmail: string;
  communicationLevel: CommunicationLevel | '';
}

export const EMPTY_PROFILE: UserProfile = {
  firstName: '',
  lastName: '',
  preferredName: '',
  city: '',
  state: '',
  country: 'United States',
  dateOfBirth: '',
  aboutMe: '',
  caregiverName: '',
  caregiverEmail: '',
  communicationLevel: '',
};

const STORAGE_KEY = 'userProfile';
const SAVE_DEBOUNCE_MS = 400;

interface UserProfileState {
  profile: UserProfile;
  loaded: boolean;
  status: 'idle' | 'editing' | 'saving' | 'saved' | 'invalid' | 'failed' | 'unavailable';

  loadFromDb: () => Promise<void>;
  updateField: <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => void;
  saveNow: () => Promise<boolean>;
}

let saveTimer: number | undefined;

function validEmail(value: string) {
  // Both debounced writes and Back must enforce the email field's rules.
  const input = document.createElement('input');
  input.type = 'email';
  input.value = value;
  return input.value === value && input.validity.valid;
}

export const useUserProfileStore = create<UserProfileState>((set, get) => ({
  profile: EMPTY_PROFILE,
  loaded: false,
  status: 'idle',

  loadFromDb: async () => {
    try {
      const row = await db.settings.get(STORAGE_KEY);
      if (get().loaded) return;
      const saved = row?.value ? JSON.parse(row.value) : {};
      const profile = { ...EMPTY_PROFILE };
      for (const key of Object.keys(profile) as (keyof UserProfile)[]) {
        if (key === 'communicationLevel') {
          if (['beginner', 'intermediate', 'advanced'].includes(saved[key])) profile[key] = saved[key];
        } else if (typeof saved[key] === 'string') profile[key] = saved[key];
      }
      set({ profile, loaded: true });
    } catch {
      if (!get().loaded) set({ status: 'unavailable' });
    }
  },

  updateField: (key, value) => {
    const profile = { ...get().profile, [key]: value };
    set({ profile, status: 'editing' });
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => void get().saveNow(), SAVE_DEBOUNCE_MS);
  },

  saveNow: async () => {
    window.clearTimeout(saveTimer);
    const { profile, loaded, status } = get();
    if (!loaded) return false;
    if (status === 'idle' || status === 'saved') return true;
    if (!validEmail(profile.caregiverEmail)) {
      set({ status: 'invalid' });
      return false;
    }
    set({ status: 'saving' });
    try {
      await db.settings.put({ key: STORAGE_KEY, value: JSON.stringify(profile) });
      // Editing continues while IndexedDB commits. Never confirm a stale snapshot.
      if (get().profile !== profile) return false;
      set({ status: 'saved' });
      return true;
    } catch {
      if (get().profile === profile) set({ status: 'failed' });
      return false;
    }
  },
}));
