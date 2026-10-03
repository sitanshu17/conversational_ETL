export type ContextTab = 'datasets' | 'schema' | 'workflows' | 'metadata';

export interface PersistedUIState {
  sidebarOpen: boolean;
  contextPanelOpen: boolean;
  contextTab: ContextTab;
}

/** Layout state lives in a cookie so the server renders panels in their persisted positions. */
export const UI_COOKIE = 'refinery-ui';

export const DEFAULT_UI_STATE: PersistedUIState = {
  sidebarOpen: true,
  contextPanelOpen: true,
  contextTab: 'datasets',
};

const TABS: ContextTab[] = ['datasets', 'schema', 'workflows', 'metadata'];

export function parseUICookie(value: string | undefined): PersistedUIState {
  if (!value) return DEFAULT_UI_STATE;
  try {
    const parsed = JSON.parse(decodeURIComponent(value)) as Partial<Record<keyof PersistedUIState, unknown>>;
    return {
      sidebarOpen: typeof parsed.sidebarOpen === 'boolean' ? parsed.sidebarOpen : DEFAULT_UI_STATE.sidebarOpen,
      contextPanelOpen:
        typeof parsed.contextPanelOpen === 'boolean' ? parsed.contextPanelOpen : DEFAULT_UI_STATE.contextPanelOpen,
      contextTab: TABS.includes(parsed.contextTab as ContextTab) ? (parsed.contextTab as ContextTab) : DEFAULT_UI_STATE.contextTab,
    };
  } catch {
    return DEFAULT_UI_STATE;
  }
}

export function serializeUICookie(state: PersistedUIState) {
  return encodeURIComponent(JSON.stringify(state));
}
