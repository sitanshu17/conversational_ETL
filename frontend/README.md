# Refinery — Conversational ETL frontend

A chat-first workspace for data engineering: upload CSV/TSV/Excel files, explore schemas, find quality issues, generate SQL, and build and run transformation pipelines in natural language.

Stack: Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · Zustand · TanStack Query · TanStack Table v9 · Vercel AI SDK v7 · Framer Motion · Lucide.

## Running

```bash
npm install
npm run dev        # http://localhost:3001
npm run build && npm start
npm run lint
```

Requires Node.js 22+ (AI SDK 7). No environment variables are needed: the app ships with an in-process mock backend seeded with three sample datasets (2.4k customers, 5.2k sales orders, 860 inventory rows) that include realistic quality problems.

## How it fits together

```
app/
  layout.tsx                 fonts, providers, no-flash theme script
  providers.tsx              TanStack Query, tooltips, toasts, store hydration
  (workspace)/               three-panel shell (sidebar · workspace · context panel)
    layout.tsx               reads the layout cookie so panels SSR in place
    page.tsx                 empty state / new chat
    chat/[id]/page.tsx       conversation
    datasets/                dataset browser and full-table explorer
    settings/                profile, appearance, model, shortcuts, billing
  api/                       mock backend (route handlers)
    chat/                    AI SDK UI-message stream (text + data parts)
    datasets/                list, upload, detail, rows, quality, download
    workflows/               start and poll pipeline runs
    sql/execute/             run a generated query
components/
  chat/                      chat view, composer, messages, markdown, code blocks
  datasets/                  data table, preview card, dataset browser/detail
  schema/ quality/ sql/ workflow/   rich response components
  layout/                    sidebar, top nav, context panel
  ui/                        shadcn/ui primitives
store/                       Zustand stores
hooks/                       TanStack Query hooks and UI hooks
services/                    typed API client
lib/chat/chat-registry.ts    AI SDK Chat instances (streams survive navigation)
lib/server/                  mock backend: parsing, profiling, SQL, transforms, agent
types/                       shared domain types
```

### Conversation flow

1. The composer calls `sendChatMessage`, which appends the user message optimistically and persists it.
2. `DefaultChatTransport` posts only the latest message plus the active dataset and model to `/api/chat`.
3. The agent (`lib/server/agent.ts`) streams markdown as `text-*` chunks and ETL results as typed `data-*` parts: `dataset-preview`, `schema`, `quality-report`, `transformation-plan`, `sql`, and `workflow-run`. Transient `data-status` and `data-title` parts drive the typing indicator and auto-titles.
4. `components/chat/message-parts.tsx` maps each part to its component.

`Chat` instances live in a module-level registry rather than in component state, so a response keeps streaming while you move between conversations.

### State

| Concern | Where |
| --- | --- |
| Conversations, messages, feedback | `store/conversation-store.ts` (localStorage) |
| Active dataset | `store/dataset-store.ts` (localStorage) |
| Theme, model, saved SQL | `store/preferences-store.ts` (localStorage) |
| Sidebar / context panel / tab | `store/ui-store.tsx` (cookie, so the server renders the persisted layout) |
| Server data: datasets, rows, quality, workflow status | TanStack Query (`hooks/use-datasets.ts`, `hooks/use-workflows.ts`) |

localStorage stores use `skipHydration` and rehydrate after mount, so server and client renders match.

## Replacing the mock backend

The mock backend keeps state in memory, so uploads and workflow runs reset when the server restarts.

- Set `NEXT_PUBLIC_ETL_API_BASE_URL` to point `services/*` at a real API that serves the same contracts (`types/`).
- For a real model, replace the body of `createAgentStream` in `lib/server/agent.ts` with `streamText` plus tools that emit the same `data-*` parts. The UI does not change.

The Express backend at the repo root (`../src`) uses different response shapes and is not wired in yet.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Enter / Shift+Enter | Send / new line |
| Esc | Stop generating |
| ⌘⇧O | New chat |
| ⌘K | Search conversations |
| ⌘B | Toggle sidebar |
| ⌘. | Toggle context panel |
| / | Focus the composer |
