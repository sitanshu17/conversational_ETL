'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';
import { serializeUICookie, UI_COOKIE, type ContextTab, type PersistedUIState } from '@/lib/ui-cookie';

export interface UIState extends PersistedUIState {
  mobileNavOpen: boolean;
  contextSheetOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleContextPanel: () => void;
  setContextPanelOpen: (open: boolean) => void;
  setContextTab: (tab: ContextTab) => void;
  setMobileNavOpen: (open: boolean) => void;
  setContextSheetOpen: (open: boolean) => void;
  /** Opens the context panel on a tab — inline on wide screens, as a sheet otherwise. */
  openContext: (tab: ContextTab) => void;
}

const WIDE_QUERY = '(min-width: 1280px)';

function createUIStore(initial: PersistedUIState) {
  return createStore<UIState>()((set, get) => ({
    ...initial,
    mobileNavOpen: false,
    contextSheetOpen: false,
    toggleSidebar: () => set({ sidebarOpen: !get().sidebarOpen }),
    setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
    toggleContextPanel: () => {
      if (window.matchMedia(WIDE_QUERY).matches) set({ contextPanelOpen: !get().contextPanelOpen });
      else set({ contextSheetOpen: !get().contextSheetOpen });
    },
    setContextPanelOpen: (contextPanelOpen) => set({ contextPanelOpen }),
    setContextTab: (contextTab) => set({ contextTab }),
    setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
    setContextSheetOpen: (contextSheetOpen) => set({ contextSheetOpen }),
    openContext: (contextTab) => {
      if (window.matchMedia(WIDE_QUERY).matches) set({ contextTab, contextPanelOpen: true });
      else set({ contextTab, contextSheetOpen: true });
    },
  }));
}

const UIStoreContext = createContext<StoreApi<UIState> | null>(null);

export function UIStoreProvider({ initialState, children }: { initialState: PersistedUIState; children: ReactNode }) {
  const [store] = useState(() => createUIStore(initialState));

  useEffect(
    () =>
      store.subscribe((state, previous) => {
        if (
          state.sidebarOpen === previous.sidebarOpen &&
          state.contextPanelOpen === previous.contextPanelOpen &&
          state.contextTab === previous.contextTab
        ) {
          return;
        }
        const value = serializeUICookie({
          sidebarOpen: state.sidebarOpen,
          contextPanelOpen: state.contextPanelOpen,
          contextTab: state.contextTab,
        });
        document.cookie = `${UI_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
      }),
    [store],
  );

  return <UIStoreContext.Provider value={store}>{children}</UIStoreContext.Provider>;
}

export function useUIStore<T>(selector: (state: UIState) => T): T {
  const store = useContext(UIStoreContext);
  if (!store) throw new Error('useUIStore must be used within <UIStoreProvider>');
  return useStore(store, selector);
}
