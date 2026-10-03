'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useConversationStore } from '@/store/conversation-store';
import { useDatasetStore } from '@/store/dataset-store';
import { usePreferencesStore } from '@/store/preferences-store';

interface PersistApi {
  persist: {
    hasHydrated: () => boolean;
    onFinishHydration: (listener: () => void) => () => void;
  };
}

/**
 * localStorage-backed stores skip automatic hydration so server and first
 * client render agree; this rehydrates them right after mount.
 */
export function useHydratePersistedStores() {
  useEffect(() => {
    void usePreferencesStore.persist.rehydrate();
    void useDatasetStore.persist.rehydrate();
    void useConversationStore.persist.rehydrate();
  }, []);
}

export function useHasHydrated(store: PersistApi) {
  return useSyncExternalStore(
    (listener) => store.persist.onFinishHydration(listener),
    () => store.persist.hasHydrated(),
    () => false,
  );
}
