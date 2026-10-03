import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_MODEL, STORAGE_KEYS } from '@/lib/config';
import { createId } from '@/lib/utils';
import type { ModelId } from '@/types/chat';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface SavedQuery {
  id: string;
  title: string;
  sql: string;
  datasetId: string;
  savedAt: number;
}

interface PreferencesState {
  theme: ThemePreference;
  modelId: ModelId;
  savedQueries: SavedQuery[];
  setTheme: (theme: ThemePreference) => void;
  setModel: (modelId: ModelId) => void;
  saveQuery: (query: Omit<SavedQuery, 'id' | 'savedAt'>) => void;
  removeQuery: (id: string) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: 'system',
      modelId: DEFAULT_MODEL,
      savedQueries: [],
      setTheme: (theme) => set({ theme }),
      setModel: (modelId) => set({ modelId }),
      saveQuery: (query) =>
        set((state) => ({
          savedQueries: [
            { ...query, id: createId('q'), savedAt: Date.now() },
            ...state.savedQueries.filter((saved) => saved.sql !== query.sql),
          ].slice(0, 50),
        })),
      removeQuery: (id) => set((state) => ({ savedQueries: state.savedQueries.filter((query) => query.id !== id) })),
    }),
    {
      name: STORAGE_KEYS.preferences,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);
