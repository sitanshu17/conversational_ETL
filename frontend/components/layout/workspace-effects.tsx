'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useDatasets } from '@/hooks/use-datasets';
import { useHasHydrated } from '@/hooks/use-hydration';
import { useHotkeys } from '@/hooks/use-hotkeys';
import { requestComposerFocus } from '@/lib/chat/events';
import { useDatasetStore } from '@/store/dataset-store';
import { useUIStore } from '@/store/ui-store';

/** Global keyboard shortcuts and workspace invariants (e.g. always have an active dataset). */
export function WorkspaceEffects() {
  const router = useRouter();
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);
  const setSidebarOpen = useUIStore((state) => state.setSidebarOpen);
  const setMobileNavOpen = useUIStore((state) => state.setMobileNavOpen);
  const toggleContextPanel = useUIStore((state) => state.toggleContextPanel);

  const { data: datasets } = useDatasets();
  const datasetStoreHydrated = useHasHydrated(useDatasetStore);
  const activeDatasetId = useDatasetStore((state) => state.activeDatasetId);
  const setActiveDataset = useDatasetStore((state) => state.setActiveDataset);

  useEffect(() => {
    if (!datasetStoreHydrated || !datasets) return;
    if (datasets.length === 0) {
      if (activeDatasetId) setActiveDataset(null);
      return;
    }
    if (!activeDatasetId || !datasets.some((dataset) => dataset.id === activeDatasetId)) {
      setActiveDataset(datasets[0].id);
    }
  }, [datasetStoreHydrated, datasets, activeDatasetId, setActiveDataset]);

  useHotkeys([
    {
      key: 'o',
      mod: true,
      shift: true,
      handler: () => {
        router.push('/');
        requestComposerFocus();
      },
    },
    { key: 'b', mod: true, handler: () => toggleSidebar() },
    { key: '.', mod: true, handler: () => toggleContextPanel() },
    {
      key: 'k',
      mod: true,
      handler: () => {
        const mobile = !window.matchMedia('(min-width: 768px)').matches;
        if (mobile) setMobileNavOpen(true);
        else setSidebarOpen(true);
        // Wait for the sidebar/drawer to open (and drop `inert`) before focusing.
        setTimeout(() => {
          const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('[data-sidebar-search]'));
          inputs.find((input) => input.offsetParent !== null && !input.closest('[inert]'))?.focus();
        }, 80);
      },
    },
    { key: '/', handler: requestComposerFocus },
  ]);

  return null;
}
