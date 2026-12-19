import { create } from 'zustand';
import type { Character } from '../types/character';

interface CharacterState {
  selectedCharacterId: string | null;
  characters: Character[];
  manifestLoaded: boolean;

  setSelectedCharacter: (id: string | null) => boolean;
  setCharacters: (chars: Character[]) => void;
  setManifestLoaded: (v: boolean) => void;
}

// Preserve the version-0 storage shape used by profile backups. Save only
// selections, never during manifest loading, and publish only committed changes.
const storageKey = 'freevoice-character';

function readSelection(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    const id = saved?.state?.selectedCharacterId;
    return typeof id === 'string' && id !== 'none' ? id : null;
  } catch {
    return null;
  }
}

export const useCharacterStore = create<CharacterState>((set) => ({
  selectedCharacterId: readSelection(),
  characters: [],
  manifestLoaded: false,
  setSelectedCharacter: (id) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ state: { selectedCharacterId: id }, version: 0 }));
    } catch {
      return false;
    }
    set({ selectedCharacterId: id });
    return true;
  },
  setCharacters: (chars) => set({ characters: chars }),
  setManifestLoaded: (v) => set({ manifestLoaded: v }),
}));
