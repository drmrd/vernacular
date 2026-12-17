# Plan: a tool registry that the tools panel, labels, cursor, and pointer handling read (#1513)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. One pull request.

Branch `feat/tool-registry`. Spec: `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, the `tool?` paragraph near line 530, Decision 5 near line 961, and the porch acceptance in section 9.3. Prior rulings: ADR-0264 (an element kind has an editor entry and the inspector looks it up), ADR-0257 (element kinds are described once per layer), ADR-0227 (an unavailable toolbar control stays focusable and gives its reason), ADR-0167 (tool rack slot). Related issues: #691 (the tool epic), #1512 (the tool spec), #1528 (tool hooks leave the fixed chain), #1525, #1514, #1516, #1547 (later tools that register here).

## Goal

A tool is one entry in a registry. The tools panel, the status-bar tool label, the plan cursor, the tool rail's per-tool controls, and the plan's pointer handling read that registry. A new tool registers one entry and touches no shared file.

## Facts this plan rests on

- `ToolId` (`editor/tools/tool-types.ts`) is a closed union of seven ids: `select`, `draw-wall`, `calibrate`, `place-opening`, `dimension`, `place-furniture`, `place-stair`. `DEFAULT_TOOL` is `select`.
- Four readers switch on the id today: `toolLabel` (`editor/tools/tool-label.ts`, read by `editor/shell/editor-shell.tsx` near line 206), `planCursor` (`editor/plan/plan-cursor.ts`, read by `editor/plan/plan-view.tsx` near line 479), the hand-written sections of `editor/tools/tools-panel.tsx` (with the `CHIP_TOOLS` set that decides the orphan tab stop), and `editor/shell/tool-rail.tsx` (which shows `OpeningTypeChooser` only under `place-opening`).
- `composePointerHandlers` (`editor/plan/compose-pointer-handlers.ts`) calls a fixed list of hooks, each gating itself on the active tool. A pan and the select-only grabs (endpoint, jamb, footprint, selection move, underlay move) claim a press first. The outer function is near the 40-line limit.
- The element editor registry (`editor/elements/element-editor.ts`, `builtin-editors.ts`, `element-editors-context.ts`) keeps order, throws on a duplicate kind, and offers a React context whose default is the builtin registry. The tool registry copies that shape.
- About thirty tool hooks and overlay helpers compare tool ids (`use-plan-authoring.ts`, `use-escape-to-select.ts`, `plan-overlay.tsx`, `overlay-announce.ts`, and others). The issue leaves them alone. They keep working when `ToolId` widens to `string`.
- End-to-end specs find chips by accessible name (`getByRole('radio', { name: 'Wall' })`). The names do not change.
- ADR-0272 is the next free number (main ends at ADR-0271). Recheck before landing.

## Global constraints

- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters, no magic numbers except -1, 0, 1, 2, 100 (tests, stories, and registries are exempt). A PascalCase component field on an entry carries the same `naming-convention` disable comment as `ElementEditor.Inspector`.
- `editor/` only. No change to `core/`, `session/`, `bridge/`, or `engine/`. No schema change and no migration.
- US English. No em-dashes. No internal shorthand. No other product names.
- Every new component `.tsx` gets a co-located story or an entry with a reason in `scripts/story-coverage/uncovered-components.ts` (ADR-0111).
- No value-import cycle: `tests/architecture/import-cycles.test.ts` stays green after every cycle.

## Decisions this plan makes

1. **One entry type, two homes.** `ToolEntry` lives in `editor/tools/tool-entry.ts`. A tool that places or draws an element kind hangs off that kind's editor as `ElementEditor.tool`. The spec's `ElementToolEntry` is this type. A tool that belongs to no kind (Select, Calibrate) is a direct entry. `BUILTIN_TOOLS` lists Select, then the tools of `BUILTIN_ELEMENT_EDITORS` in registry order, then Calibrate.
2. **The entry carries what the readers need, as data.** It holds a label, a cursor, an optional chip placement (section and order), an optional custom chip component, an optional rail `Options` component, and an optional pointer-handler hook. A reader never names a tool id.
3. **`ToolId` becomes `string`,** the id of a registered tool. `DEFAULT_TOOL` stays `'select'`. A test registry can then register an id the product does not know.
4. **The panel keeps its layout; the registry fills it.** Section headings and the grid flag stay panel data. Chips sort by `order` within their section. The three planned placeholders (Fireplace, Chimney, Label) stay panel data with a section and an order, since they are not tools yet. The orphan tab stop goes to the Select chip when the active entry has no chip.
5. **Door and Window stay one tool with a custom chip.** The opening entry's `Chip` renders both chips (moved out of the panel into the opening folder). Its `Options` is `OpeningTypeChooser`. The Stairs chip moves into the stair folder with its availability check.
6. **The built-in pointer chain stays fixed; registered tools get one slot.** The seven built-in hooks also feed the redraw and the overlay, and they leave the chain with #1528. A new tool's `usePointerHandlers` runs in `ActiveToolPointerHost`, a component keyed by the active tool id so the hook order never changes. The host writes the handlers to a ref. `composePointerHandlers` reads `activeTool()` in the tool slot of every event, after the pan and the select-only grabs.
7. **An architecture test pins the readers.** `tests/architecture/tool-readers-know-no-tool-id.test.ts` reads `tool-label.ts`, `plan-cursor.ts`, `tools-panel.tsx`, and `tool-rail.tsx` as text and fails on any built-in tool id literal.

## Open decisions

Each has a recommendation, and the plan is written for it.

1. **Built-in tools: fixed chain or registry hooks?** (a) Keep the fixed chain for the seven built-in tools and route only registered tools through `usePointerHandlers` (recommended: the built-in hooks also return drawing state the redraw reads, and #1528 moves them one at a time). (b) Give each built-in entry a selector over `PointerSources` now. That rewrites the chain twice.
2. **Where does the Dimension tool live?** (a) On `dimensionEditor.tool` (recommended: dimension is a kind with an editor, so the rule in decision 1 puts it there). (b) A direct entry, as the issue text lists it. Either way the panel and label are unchanged.
3. **`ToolId` as `string` or a branded string?** (a) Plain `string` (recommended: the existing switches keep compiling and a test registers any id). (b) A brand made by `createToolRegistry`. It adds casts at every `setTool('select')` call with no caught bug to show for it.
4. **Chip order: a number on the entry, or a list in the panel?** (a) `chip.order` on the entry (recommended: a new tool places itself without editing the panel). (b) An ordered id list in the panel. That brings back the shared-file edit the issue removes.

## Contract

```ts
// editor/tools/tool-types.ts
export type ToolId = string
export const DEFAULT_TOOL: ToolId = 'select'

// editor/tools/tool-entry.ts
export type ToolSection = 'select' | 'draw' | 'period' | 'annotate'
export type ToolCursor = 'crosshair' | 'grab' | 'default'
export interface ToolPointerHandlers {
  onPointerDown?: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerMove?: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerUp?: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerCancel?: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerLeave?: () => void
  onDoubleClick?: () => void
}
export interface ToolChipProps {
  entry: ToolEntry
  active: boolean
  select: () => void
  fallbackTabStop: boolean
}
export interface ToolChipPlacement {
  section: ToolSection
  order: number
  Chip?: ComponentType<ToolChipProps> // absent: the panel draws the standard chip
}
export interface ToolEntry {
  id: ToolId
  label: string
  icon?: Icon // Phosphor icon component, as the panel uses today
  cursor: ToolCursor
  chip?: ToolChipPlacement // absent: the tool has no chip (Calibrate, Furniture)
  Options?: ComponentType // rail controls shown while the tool is active
  usePointerHandlers?: () => ToolPointerHandlers
}
export interface ToolRegistry {
  readonly tools: readonly ToolEntry[]
  tool(id: ToolId): ToolEntry | undefined
}
export function createToolRegistry(tools: readonly ToolEntry[]): ToolRegistry
// throws Error(`Tool "${id}" is registered twice`)

// editor/elements/element-editor.ts (added field)
export interface ElementEditor {
  /* existing fields */ tool?: ToolEntry
}

// editor/tools/builtin-tools.ts
export const BUILTIN_TOOLS: ToolRegistry

// editor/tools/tool-registry-context.ts
export function ToolRegistryProvider(props: {
  registry: ToolRegistry
  children: ReactNode
}): ReactElement
export function useToolRegistry(): ToolRegistry // BUILTIN_TOOLS without a provider

// editor/tools/tool-label.ts
export function toolLabel(registry: ToolRegistry, id: ToolId): string // falls back to the id
// editor/tools/use-active-tool-label.ts
export function useActiveToolLabel(): string

// editor/plan/plan-cursor.ts
export function planCursor(entry: ToolEntry | undefined, panning: boolean): string
// panning: 'grabbing'; else entry.cursor; no entry: 'default'
```

Built-in entry values (the readers must produce exactly today's output):

| id                | home                   | label     | cursor    | chip                                   |
| ----------------- | ---------------------- | --------- | --------- | -------------------------------------- |
| `select`          | direct                 | Select    | grab      | select, 0                              |
| `draw-wall`       | `wallEditor.tool`      | Wall      | crosshair | draw, 0                                |
| `place-opening`   | `openingEditor.tool`   | Opening   | crosshair | draw, 1, custom Chip (Door and Window) |
| `dimension`       | `dimensionEditor.tool` | Dimension | crosshair | annotate, 0                            |
| `place-furniture` | `furnitureEditor.tool` | Furniture | default   | none                                   |
| `place-stair`     | `stairEditor.tool`     | Stairs    | crosshair | period, 2, custom Chip (availability)  |
| `calibrate`       | direct                 | Calibrate | crosshair | none                                   |

Panel placeholders: Fireplace (period, 0), Chimney (period, 1), Label (annotate, 1). Icons stay as today: CursorClick, Minus, Door, FrameCorners, Stairs, Ruler, Flame, Buildings, Tag.

## Cycles

| #   | Behavior                                                                                                                                 | Test files                                                                                                                                                     | Production files                                                                                                                                                                                                                                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | A tool registry keeps its entries in order, finds one by id, and refuses a duplicate id                                                  | `editor/tools/tool-entry.test.ts`                                                                                                                              | `editor/tools/tool-entry.ts`                                                                                                                                                                                                                                 |
| 2   | The built-in registry lists the seven tools with the values above, kind tools come from their editors, and a provider swaps the registry | `editor/tools/builtin-tools.test.ts`, `editor/tools/tool-registry-context.test.tsx`                                                                            | `editor/tools/tool-types.ts`, `builtin-tools.ts`, `select-tool.ts`, `calibrate-tool.ts`, `tool-registry-context.ts`; `editor/elements/element-editor.ts`; `editor/elements/{wall,opening,dimension,furniture,stair}/*-editor.ts`                             |
| 3   | The status-bar tool label reads the registry                                                                                             | `editor/tools/tool-label.test.ts` (retrofit), `editor/tools/use-active-tool-label.test.tsx`                                                                    | `editor/tools/tool-label.ts`, `use-active-tool-label.ts`; `editor/shell/editor-shell.tsx`                                                                                                                                                                    |
| 4   | The plan cursor reads the active entry                                                                                                   | `editor/plan/plan-cursor.test.ts` (retrofit)                                                                                                                   | `editor/plan/plan-cursor.ts`, `plan-view.tsx`                                                                                                                                                                                                                |
| 5   | The tools panel draws its chips from the registry                                                                                        | `editor/tools/tools-panel-registry.test.tsx`                                                                                                                   | `editor/tools/tools-panel.tsx`, `tool-chip.tsx`, `tool-sections.ts`; `editor/elements/opening/opening-tool-chips.tsx`, `opening-editor.ts`; `editor/elements/stair/stair-tool-chip.tsx`, `stair-editor.ts`; `scripts/story-coverage/uncovered-components.ts` |
| 6   | The tool rail shows the active entry's options                                                                                           | `editor/shell/tool-rail.test.tsx`                                                                                                                              | `editor/shell/tool-rail.tsx`; `editor/elements/opening/opening-editor.ts`                                                                                                                                                                                    |
| 7   | A registered tool's pointer handlers receive the plan's pointer events                                                                   | `editor/plan/compose-pointer-handlers.test.ts`, `editor/plan/active-tool-pointer-host.test.tsx`                                                                | `editor/plan/compose-pointer-handlers.ts`, `active-tool-pointer-host.tsx`, `plan-view.tsx`; `scripts/story-coverage/uncovered-components.ts`                                                                                                                 |
| 8   | Proof: a tool registered only in a test shows, labels, sets the cursor, and receives a press; readers name no id                         | `editor/tools/registered-tool-acceptance.test.tsx`, `editor/tools/registered-tool-test-support.tsx`, `tests/architecture/tool-readers-know-no-tool-id.test.ts` | none                                                                                                                                                                                                                                                         |

### Cycle 1: the registry

- Tests: `createToolRegistry([a, b]).tools` is `[a, b]` in that order; `tool('b')` is `b`; `tool('missing')` is `undefined`; `createToolRegistry([a, a])` throws `Tool "a" is registered twice`.
- Implementer: the contract types and `createToolRegistry` in `tool-entry.ts`. Mirror `createElementEditorRegistry`.
- Accept: the new test passes; `pnpm typecheck` clean.

### Cycle 2: the built-in entries

- Tests (`builtin-tools.test.ts`): `BUILTIN_TOOLS.tools.map((t) => t.id)` is `['select', 'draw-wall', 'place-opening', 'dimension', 'place-furniture', 'place-stair', 'calibrate']`; each entry's `label`, `cursor`, `chip?.section`, and `chip?.order` match the table; `BUILTIN_ELEMENT_EDITORS.editor('wall')?.tool` is `BUILTIN_TOOLS.tool('draw-wall')` (same for opening, dimension, furniture, stair); the room, chimney, and roof editors have no `tool`. (`tool-registry-context.test.tsx`): `useToolRegistry()` with no provider returns `BUILTIN_TOOLS`; inside `ToolRegistryProvider` it returns the given registry.
- Implementer: `ToolId = string`; `selectTool` and `calibrateTool` as direct entries; `tool` on the five editors; `BUILTIN_TOOLS` built from them in the order of decision 1; context mirrors `element-editors-context.ts`. No `Chip` or `Options` yet (cycles 5 and 6 add them).
- Accept: new tests pass; the whole suite passes unchanged (`ToolId` widening breaks nothing); `pnpm typecheck`, `pnpm lint` clean; the import-cycle test passes.

### Cycle 3: the status-bar label

- Tests: retrofit `tool-label.test.ts` to `toolLabel(BUILTIN_TOOLS, 'place-furniture')` is `'Furniture'` and the three existing cases; `toolLabel(createToolRegistry([stamp]), 'test-stamp')` is `'Stamp'`; an unregistered id returns the id. `use-active-tool-label.test.tsx`: under `ToolRegistryProvider` (builtins plus `stamp`) and `ActiveToolProvider initialTool="test-stamp"`, `useActiveToolLabel()` is `'Stamp'`.
- Implementer: `toolLabel(registry, id)`; `useActiveToolLabel()` reads `useToolRegistry()` and `useActiveTool()`; `editor-shell.tsx` renders `` `Tool: ${useActiveToolLabel()}` ``.
- Accept: tests pass; `editor-statusbar--default` story baseline unchanged.

### Cycle 4: the cursor

- Tests: retrofit `plan-cursor.test.ts` to pass `BUILTIN_TOOLS.tool(id)` for every existing case (the expected cursors stay); add: furniture idle is `'default'`; `planCursor(undefined, false)` is `'default'`; `planCursor(undefined, true)` is `'grabbing'`; a test entry with cursor `'crosshair'` gives `'crosshair'`.
- Implementer: `planCursor(entry, panning)`; `plan-view.tsx` passes `useToolRegistry().tool(layers.tool)`.
- Accept: tests pass; plan-view suites pass unchanged.

### Cycle 5: the panel from the registry

- Tests (`tools-panel-registry.test.tsx`, providers as in `tools-panel.test.tsx`, plus `ToolRegistryProvider`):
  - With builtins plus `{ id: 'test-stamp', label: 'Stamp', cursor: 'crosshair', chip: { section: 'annotate', order: 5 } }`, the Annotate group's radios read `Dimension`, `Label`, `Stamp` in that order; clicking `Stamp` makes it `aria-checked="true"`.
  - An entry with no `chip` gives no radio.
  - Two test entries at annotate order 5 appear in registry order.
  - A registry built without `place-stair` shows no `Stairs` radio and still shows `Fireplace` and `Chimney`.
  - With the active tool set to an entry with no chip, the `Select` radio holds `tabIndex` 0.
- Every existing test in `tools-panel.test.tsx`, `tools-panel-stairs.test.tsx`, and `tools-panel-chip-reasons.test.tsx` passes unchanged.
- Implementer: move `Chip` and `ReasonDescription` to `tool-chip.tsx`; section headings, grid flags, and placeholders to `tool-sections.ts`; the Door and Window chips to `opening-tool-chips.tsx` as the opening entry's `chip.Chip`; `useStairsUnavailable` and the Stairs chip to `stair-tool-chip.tsx` as the stair entry's `chip.Chip`. The panel merges chips and placeholders per section by `order` and draws `chip.Chip ?? ToolChip`. Remove `CHIP_TOOLS`. Add allowlist entries for the three new component files (reason: drawn by the Tools panel story).
- Accept: tests pass; `editor-toolspanel--default` story baseline unchanged (byte-identical DOM order and classes); import-cycle test passes; `tools-panel.tsx` under 300 lines.

### Cycle 6: rail options

- Tests (`tool-rail.test.tsx`): a test entry with `Options` rendering `<p>Stamp options</p>`, with `initialTool="test-stamp"`, shows that text in the rail; with `select` active it does not show. Existing: under `place-opening` the opening type chooser still appears (add the assertion if no test holds it).
- Implementer: the rail renders `useToolRegistry().tool(tool)?.Options`; the opening entry gets `Options: OpeningTypeChooser`.
- Accept: tests pass; `editor-openingtypechooser--default` baseline unchanged.

### Cycle 7: pointer handlers

- Tests (`compose-pointer-handlers.test.ts`): retrofit `sourcesWith` so `activeTool` defaults to `() => ({})`. New: with inert built-ins, a press reaches `activeTool().onPointerDown` with the event; the same for move, up, cancel, leave, and double click; a press the pan claims does not reach it; an `activeTool()` result with no handlers does not throw. (`active-tool-pointer-host.test.tsx`): rendering the host for an entry whose `usePointerHandlers` returns spies fills the ref with them; rerendering with an entry that has no hook empties the ref to `{}`; switching between two hook entries does not throw a hook-order error.
- Implementer: `activeTool: () => ToolPointerHandlers` on `PointerSources`, called after the built-in tool calls in each event (extract helpers to stay under 40 lines); `ActiveToolPointerHost` (`{ entry, handlersRef }`, renders `null`, writes in a layout effect); `plan-view.tsx` renders the host keyed by the active tool id and passes `() => handlersRef.current`. Allowlist the host (reason: renders nothing).
- Accept: tests pass; all `plan-view-*` suites pass unchanged.

### Cycle 8: the done-when proof

- `registered-tool-test-support.tsx`: a harness that mounts the plan providers (as `plan-view-wall-harness-test-support.tsx` does) with `ToolRegistryProvider registry={createToolRegistry([...BUILTIN_TOOLS.tools, stamp])}`, the `ToolsPanel`, and the `PlanView`.
- `registered-tool-acceptance.test.tsx`, one entry `stamp` defined in the test file only (label `Stamp`, cursor `crosshair`, chip annotate 5, `usePointerHandlers` returning a spy `onPointerDown`):
  - the `Stamp` radio is in the panel;
  - clicking it sets the canvas `Floor plan` style cursor to `crosshair`;
  - a pointer press on the canvas calls the spy once.
- `tool-readers-know-no-tool-id.test.ts`: none of the four reader files contains any of the seven built-in ids as a quoted literal.
- Commit as `test:` proof commits. If either test fails, the gap goes back to the cycle that owns it.
- Accept: both pass; `git diff origin/main --stat` lists no shared file changed by this cycle.

## Review focus

1. A tool switch mid-gesture (press under one tool, release under another): the host remounts and the ref empties, so the release must not reach the old tool's handler. Cycle 7's host test checks the empty ref after a switch.
2. Two chips at the same `order` in one section: sorting must be stable by registry order, so the panel stays deterministic. Cycle 5 adds a test with two equal orders.
3. Keyboard roving across a custom chip that draws two radios (Door, Window): arrow keys must still visit every radio once. The existing roving tests cover it, and they must pass unchanged.
4. An active tool id that no entry has (a stale id from a test or a removed tool): label falls back to the id, cursor is `default`, panel gives Select the tab stop. Cycles 3, 4, and 5 test it.
5. Stairs availability after the move to the stair folder: the reason text and the focusable unavailable chip (ADR-0227) stay. `tools-panel-stairs.test.tsx` and `tools-panel-chip-reasons.test.tsx` pass unchanged.

## Baselines

No baseline changes. These must stay byte-identical, and a diff in any of them is a defect:

- `e2e/stories/__screenshots__/editor-toolspanel--default-linux.png`
- `e2e/stories/__screenshots__/editor-statusbar--default-linux.png`
- `e2e/stories/__screenshots__/editor-openingtypechooser--default-linux.png`
- `e2e/tests/visual-regression.spec.ts-snapshots/home-*.png`

The tool rail has no story (it is allowlisted). Its look is covered by the home screenshot.

## Records

Docs commit at the end of the pull request:

- ADR-0272, drafted below.
- Spec `docs/specs/2026-12-07-element-descriptors-and-scene-view.md` near line 530: replace "`tool?` arrives with slice 9 ... need to offer a tool." with "`tool?` is a `ToolEntry` (`editor/tools/tool-entry.ts`, ADR-0272). It holds the label, the cursor, the chip placement, the rail options, and the pointer-handler hook. Tools that belong to no kind are direct entries in `BUILTIN_TOOLS`."
- The humanizer pass on both.

### ADR-0272 draft

File: `docs/knowledge/decisions/ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool.md`. Related: ADR-0264, ADR-0257, ADR-0227, ADR-0167.

> **Context.** Adding a tool meant editing the tool id union, the label switch, the cursor sets, the tools panel's sections, the tool rail, and the pointer chain. The element descriptor spec left `ElementEditor.tool` unshaped until this slice.
>
> **Decision.** A tool is one `ToolEntry` in a `ToolRegistry`. A tool that draws or places an element kind hangs off that kind's editor as `ElementEditor.tool`. Select and Calibrate are direct entries. The entry carries the label, the cursor, an optional chip placement (section, order, custom chip), optional rail options, and an optional pointer-handler hook. The tools panel, the status label, the cursor, and the rail read the registry and name no tool id; an architecture test pins that. `ToolId` is a string. The seven built-in tools keep their place in the fixed pointer chain until #1528 moves them; a registered tool's hook runs in a host component keyed by the active tool, and the chain calls its handlers after the pan and the select-only grabs.
>
> **Rejected.** Moving the built-in tools to registry hooks now (it rewrites the chain twice, since their hooks also feed the redraw). A panel-owned ordered id list (a new tool would edit it). A branded `ToolId` (casts with no caught bug).
>
> **Consequences.** A new tool registers one entry, from its kind's editor or a direct list, and touches no shared file. Tool hooks still compare ids until #1528 and the keyboard router of #1512 replace them. A placement preview for a registered tool is a later, additive field.

## Gate

After each green and after the final commit, with `/Users/dan/.nvm/versions/node/v22.22.3/bin` first on `PATH`:

`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`

The main thread runs `pnpm green:proof --commit HEAD` in the background during each blue review (ADR-0225).

## Not in this plan

- Roof, Chimney, and Porch tools (#1551, #1558, #1515). They register through this registry.
- The tool-id comparisons inside tool hooks and overlay helpers (#1528), and keyboard routing (#1512).
- The underlay grab rule (#1372) stays with its issue.
- Placement previews for registered tools: a later additive field on the entry or the hook result.
