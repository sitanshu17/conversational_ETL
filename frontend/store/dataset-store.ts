import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { STORAGE_KEYS } from '@/lib/config';

interface DatasetState {
  activeDatasetId: string | null;
  setActiveDataset: (id: string | null) => void;
}

export const useDatasetStore = create<DatasetState>()(
  persist(
    (set) => ({
      activeDatasetId: null,
      setActiveDataset: (activeDatasetId) => set({ activeDatasetId }),
    }),
    {
      name: STORAGE_KEYS.activeDataset,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);
