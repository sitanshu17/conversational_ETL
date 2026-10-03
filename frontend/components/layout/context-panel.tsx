'use client';

import { motion } from 'framer-motion';
import { PanelRightClose } from 'lucide-react';
import { DatasetsTab } from '@/components/datasets/datasets-tab';
import { MetadataTab } from '@/components/datasets/metadata-tab';
import { SchemaTab } from '@/components/schema/schema-tab';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { WorkflowsTab } from '@/components/workflow/workflows-tab';
import type { ContextTab } from '@/lib/ui-cookie';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/store/ui-store';

export const CONTEXT_PANEL_WIDTH = 340;

export function ContextPanel() {
  const open = useUIStore((state) => state.contextPanelOpen);
  const sheetOpen = useUIStore((state) => state.contextSheetOpen);
  const setSheetOpen = useUIStore((state) => state.setContextSheetOpen);

  return (
    <>
      <motion.aside
        initial={false}
        animate={{ width: open ? CONTEXT_PANEL_WIDTH : 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 40, mass: 0.8 }}
        className={cn('hidden h-full shrink-0 overflow-hidden border-border bg-background xl:block', open ? 'border-l' : 'border-l-0')}
        aria-label="Context panel"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="h-full" style={{ width: CONTEXT_PANEL_WIDTH }}>
          <ContextPanelContent />
        </div>
      </motion.aside>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right" showClose={false} className="w-[min(92vw,360px)] p-0 xl:hidden">
          <SheetTitle className="sr-only">Context panel</SheetTitle>
          <ContextPanelContent inSheet />
        </SheetContent>
      </Sheet>
    </>
  );
}

const TABS: { value: ContextTab; label: string }[] = [
  { value: 'datasets', label: 'Datasets' },
  { value: 'schema', label: 'Schema' },
  { value: 'workflows', label: 'Workflows' },
  { value: 'metadata', label: 'Metadata' },
];

function ContextPanelContent({ inSheet = false }: { inSheet?: boolean }) {
  const tab = useUIStore((state) => state.contextTab);
  const setTab = useUIStore((state) => state.setContextTab);
  const setSheetOpen = useUIStore((state) => state.setContextSheetOpen);
  const setPanelOpen = useUIStore((state) => state.setContextPanelOpen);
  const close = () => (inSheet ? setSheetOpen(false) : setPanelOpen(false));

  return (
    <Tabs value={tab} onValueChange={(value) => setTab(value as ContextTab)} className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border/70 px-3">
        <TabsList className="min-w-0 flex-1">
          {TABS.map(({ value, label }) => (
            <TabsTrigger key={value} value={value} className="min-w-0 px-1 text-xs">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <Button variant="subtle" size="icon-sm" aria-label="Close context panel" onClick={close}>
          <PanelRightClose />
        </Button>
      </div>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <TabsContent value="datasets" className="p-3">
          <DatasetsTab />
        </TabsContent>
        <TabsContent value="schema" className="p-3">
          <SchemaTab />
        </TabsContent>
        <TabsContent value="workflows" className="p-3">
          <WorkflowsTab />
        </TabsContent>
        <TabsContent value="metadata" className="p-3">
          <MetadataTab />
        </TabsContent>
      </div>
    </Tabs>
  );
}
