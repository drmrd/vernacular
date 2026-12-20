# Plan: the command layer (#1450, for #1451 to #1462 and #1648)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. One pull request for each sub-issue, in
> the order of the table below. `main` passes the full check chain after every cycle.

Spec: `docs/specs/2026-12-18-command-layer.md` (section numbers below refer to it). Decision record: ADR-0282. Prior rulings: ADR-0005 (handlers assign whole slices), ADR-0176 (commands and undo steps as data, change sets), ADR-0177 (transactions), ADR-0179 (rules in handlers), ADR-0186 (counts gated, times reported), ADR-0122 (opening edits clamp against neighbors). Epic: #686. Later users: #691 and #1523 to #1528.

## Goal

A command with the wrong parameters does not compile. A history entry is plain data. Every change reports what it changed. A change in progress runs in a transaction that every view shows and no save writes. A broken rule is a named rejection that no caller can skip.

## Pull requests

| Order | Sub-issue | Branch                                      | Cycles    | Needs        |
| ----- | --------- | ------------------------------------------- | --------- | ------------ |
| 1     | #1451     | `feat/type-the-structure-commands`          | 1 to 9    | this plan    |
| 2     | #1452     | `feat/remove-untyped-command-dispatch`      | 10 to 17  | #1451        |
| 3     | #1453     | `feat/undo-steps-as-data`                   | 18 to 22  | #1452        |
| 4     | #1454     | `feat/change-set-with-every-history-step`   | 23 to 32  | #1453        |
| 5     | #1455     | `feat/invalidate-scene-caches-from-changes` | 33 to 35  | #1454        |
| 6     | #1460     | `feat/reject-commands-with-a-named-rule`    | 36 to 46  | #1454        |
| 7     | #1456     | `feat/session-transactions`                 | 47 to 60  | #1454, #1460 |
| 8     | #1457     | `feat/live-move-and-wall-drags`             | 61 to 66  | #1456        |
| 9     | #1458     | `feat/live-handle-and-underlay-drags`       | 67 to 72  | #1457        |
| 10    | #1459     | `feat/field-edits-in-transactions`          | 73 to 80  | #1456        |
| 11    | #1461     | `fix/reject-overlapping-openings`           | 81 to 85  | #1460        |
| 12    | #1462     | `fix/enforce-editor-rules-in-handlers`      | 86 to 96  | #1461        |
| 13    | #1648     | `feat/report-rule-breaks-on-open`           | 97 to 100 | #1462        |

#1455, #1460, and #1456 all need only #1454. This plan runs #1460 before #1456 so that the transaction cycles can use rejections. If #1456 is built first, cycles 55 and 56 move to the end of the #1460 pull request, and a step on an ended transaction returns `unchanged` until then.

## Facts this plan rests on

Checked at `e98dea8ab`.

- `core/commands/handlers/` registers 89 commands in 20 files. `registerAllProjectCommands` calls each file's register function and then `bindRoomRecordsInEveryHandler`. The count is pinned in `core/commands/handlers/register-all-project-commands.test.ts`.
- `Command<P = unknown>` and `CommandHandler<S, P>` are in `core/commands/command.ts`. `CommandRegistry<S>.register<P>(type: string, handler)` checks nothing. `Dispatcher<S>` has the constructor `(root, registry, options?: { maxHistory? })`, and 50 call sites in 40 files build one, all but the session's in tests and test kits.
- `captureInverse(root)` (`core/commands/inverse-capture.ts`) returns `{ state, inverse: { revert() } }` and keeps the first prior value of each top-level key in a closure.
- Ten creators attach `coalesceWith`: `setChimney`, `moveStair`, `setRoofOutline`, `setRoofParameters`, `setPorchOutline`, `setPorchParameters`, `setPorchSteps`, `renameFloor`, `setFloorCeilingHeight`, and `setFloorElevation`. Callers in `editor/`: `chimney-inspector.tsx` (`setChimney`), `move-stair.ts` (`moveStair`), `roof-inspector.tsx` (`setRoofParameters`), `porch-inspector.tsx` (`setPorchParameters`), `porch-steps-props.ts` (`setPorchSteps`), `editor-shell.tsx` (`renameFloor`). The other four have no caller outside tests.
- `COMMAND_SAMPLES` (`core/commands/testing/command-samples.ts`) holds sample parameters for every registered type as `Record<string, (project) => unknown>`. Three sweeps read it: `commands-keep-schema.test.ts`, `extensions-survive.test.ts`, `entrance-every-command.test.ts`.
- No handler makes an id. `newRoomRecordId` is called from `roomTarget`, which runs when a command is created.
- Production `dispatch(` call lines: 7 in 4 files of `session/`, 89 in 54 files of `editor/`, none in production files of `bridge/` or `app/`. Outside `core/`, commands are built only through creators. One cast: `editor/plan/underlay-menu-panel.tsx:24`. Five files annotate `Command<XParams>`: `editor/plan/dimension-tool.ts`, `underlay-move-drag.ts`, `place-stair.ts`, `move-stair.ts`, `move-drag.ts`. One test fixture casts: `editor/plan/authoring-tool-handlers-test-fixtures.ts`.
- `session.undo()` and `session.redo()` return a boolean. Callers: `editor/commands/editor-commands.ts:29,39`, `editor/plan/use-wall-run.ts:133`, and two buttons in `editor/shell/editor-shell.tsx` that ignore it.
- `requireRule` and `checkNumber` have about 50 call sites in 9 files: `core/roof/roof-rules.ts`, `core/porch/porch-rules.ts`, `core/geometry/convex-loop-rules.ts`, the roof, porch, chimney, and element handler files, and `require-floor.ts`. `InvalidLengthError` comes from `core/units/length-bounds.ts`, which the pack tool loads under plain node, so that file takes erasable syntax only and imports nothing new.
- `editor/plan/length-rejection-message.ts` reads `err.cause`. Callers: `editor/plan/length-field.tsx`, `editor/elements/pitch-field.tsx`, `editor/elements/porch/porch-inspector.tsx`. `editor/plan/use-load-underlay-image.ts` catches around a dispatch.
- `createSceneGraphDeriver(kinds)` returns a function. `session/editor-session/editor-session.ts` is its only production caller, and 27 test files call it. Its cache entries compare `floorId` and `defaultCeilingHeight` by hand.
- Session readers of `getProject()`: `session/autosave/autosave-write.ts:122`, `session/handle/handle-record.ts:90`, `session/flows/export-archive.ts:47`, `session/flows/asset-users.ts:47`. App readers: `app/card-export.ts`, `app/owner-memory.ts`, `app/use-export-actions.ts`, `app/use-workspace-state.ts`, `app/app.tsx`, `app/projects-screen.tsx`. `session/handle/session-mark.ts` and `session/autosave/create-autosave.ts:90` count notifications.
- `session/handle/refuse-edits-after-close.ts` replaces `dispatch`, `undo`, and `redo` on the session object. Handle notices are the union `HandleNotice` in `session/handle/handle-types.ts`, delivered once through `DocumentHandle.onNotice`; `app/use-handle-notices.ts` turns them into messages.
- Typecheck covers test files, so a `// @ts-expect-error` line is a type-level test. `core/color/color-accuracy.test.ts` has an example.
- Count gates: `tests/performance/scene-rebuild-counts.test.ts` with `baseline-scene-rebuild.json`, and `plan-draw-counts.test.ts` with `baseline-plan-draw.json`. `pnpm perf:report` runs `scripts/performance/report-times.mjs`.

## Global constraints

- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters, no magic numbers. `core/commands/dispatcher.ts` is 113 lines now; history and the open transaction go into their own files before it grows past the limit.
- Layers: `core/` imports no other layer. `session/` imports `core/` and `storage/`, and no React, Three.js, or DOM global. All mutations go through `dispatch`. No new dependency.
- No value-import cycle: `tests/architecture/import-cycles.test.ts` passes after every cycle. Handler files import their own part of the command map and never `project-command-map.ts`.
- No schema change, no migration, and no new registered command anywhere in this plan. If a cycle does add a command, its RED step also adds the sample to `core/commands/testing/project-command-samples.ts` and raises the count in `register-all-project-commands.test.ts`.
- A type-level cycle is RED when `pnpm typecheck` fails on an unused `@ts-expect-error`. The test commit says so in its body. Each such test file also holds one run-time `it`.
- A test that is expected to pass when it is written (it pins a behavior the cycle before it produced) goes into the RED commit of the cycle named for it, as a second test file. No `test:` commit stands alone.
- `refactor:` commits never edit test bodies. A fixture retrofit that a changed signature forces lands in the RED commit.
- US English. No em-dashes. No internal shorthand. No other product names. Invented test buildings only.
- Messages of existing rules do not change. Editor text for a refusal stays what it is.

## Decisions this plan makes

1. **Handler files take a narrow registrar.** `CommandRegistrar<S, Map>` has only `register`. `registerWallCommands(registry: CommandRegistrar<Project, WallCommands>)` compiles against a `CommandRegistry<Project, ProjectCommandMap>` and keeps every handler file free of the joined map. This was checked with `tsc` under the repository's strict options.
2. **The untyped path has its own name while it lasts.** In cycle 2 every existing `.register(` call becomes `.registerUntyped(`, and `register` is the typed method. A file moves by changing its calls back. Cycle 17 deletes `registerUntyped`.
3. **`dispatch` takes `ProjectCommand | Command` until cycle 17.** While the untyped member is in the union, a wrong literal still compiles at `dispatch`, so the type-level tests of #1451 check the creator's return type and a `ProjectCommand<Type>` annotation. Cycle 17 narrows `dispatch` and adds the test at the call.
4. **A coalescing creator keeps its member until #1459.** It returns `ProjectCommand<Type> & LegacyCoalescing`, where `LegacyCoalescing` is `{ coalesceWith?(previous: Command): Command | null }` in `core/commands/command.ts`. The dispatcher stores `{ type, params, description }` in the history entry and nothing else.
5. **The dispatcher gets its change reader injected.** `DispatcherOptions.readChanges?: (patch: DocumentPatch) => ChangeSet`. The session passes `projectChangeReader(BUILTIN_ELEMENT_KINDS)`. The default lists each replaced key whose content differs as a part, which is enough for tests of the dispatcher on a small state. `core/commands/` never imports the built-in kinds.
6. **`unchanged` is decided by the change reader.** An empty change set means the dispatcher reverts the patch and records nothing, even when a handler built a new array with the same items.
7. **The rule types live beside the rules.** `Rejection`, `RuleName`, and `RuleDetails` go in `core/model/rejection.ts`, next to `require-rule.ts`. `rejectionOf(error)` goes in `core/commands/rejection-of.ts`, because it also knows `InvalidLengthError`.
8. **Rule names arrive area by area behind an overload.** `requireRule(holds, rule, message)` is the form to keep. The old `requireRule(holds, message)` stays as an overload that reports the rule `rule/unnamed` until every call site has a name; cycle 46 deletes the overload and the name.
9. **A typed table of rule-breaking samples.** `core/commands/testing/rule-breaking-samples.ts` is `{ [Name in RuleName]: (project) => ProjectCommand }`. A rule with no sample fails to compile, and one sweep dispatches every sample and reads its name back.
10. **The deriver invalidates by a counter for each floor.** A cache entry stores the floor id and that floor's counter at the time. `invalidate(changes)` raises the counter of each floor in `changes.floors.changed`. An entry is valid when both still match. `WeakMap` entries need no walk.
11. **`createSceneGraphDeriver` returns `{ derive, invalidate }`.** The 27 test files that call it destructure `derive` in the RED commit of cycle 33.
12. **One helper for drags and one for fields.** `editor/plan/drag-transaction.ts` opens a transaction on the first update and replaces its content on each one. `editor/commands/use-field-transaction.ts` does the same for an inspector field. No drag hook and no field calls `beginTransaction` itself.
13. **The wall run stays as it is.** `editor/plan/use-wall-run.ts` moves onto a transaction with #1523, under the tool contract. Nothing in this plan changes it beyond the return type of `undo` in cycle 31.

## Open decisions

The owner rules on these from the brief. Each has a recommendation, and the plan is written for it. The numbers match section 19 of the spec.

1. How undo steps are stored and how changes are worked out: recorded slices and comparison (recommended), element-level patches, or declarations in each handler. Another ruling rewrites cycles 18 to 26.
2. Whether `coalesceWith` stays: remove it (recommended), keep both, or keep it for typed text. Another ruling replaces cycles 73 to 80 with one cycle that pins a coalesced entry inside a transaction.
3. Another write while a change is in progress: commit first (recommended), refuse, or discard. Another ruling rewrites cycles 51 and 58.
4. A step that breaks a rule during a drag: refuse the step (recommended), cancel the drag, or check on release. Another ruling rewrites cycles 55 and 56.
5. Which editor refusals become document rules: the twelve of section 10.3 (recommended). A rule the owner strikes drops its cycle from 86 to 96.
6. A stored plan that breaks a rule: report only (recommended), offer a repair, or repair on open. A repair needs a new sub-issue; cycles 97 to 100 stay.
7. The 3D view during a drag: skip steps (recommended), wait for the pointer to rest, or hold the plan. Another ruling changes cycle 66.
8. A wall run as one undo step: belongs to #1523. Nothing here depends on it.

## Contract

Signatures only. The spec has the meaning of each.

```ts
// core/commands/command.ts
export type CommandOf<Map, Type extends keyof Map = keyof Map> = {
  [T in Type]: { readonly type: T; readonly params: Map[T]; readonly description: string }
}[Type]
export interface CommandHandler<S, P> {
  apply(state: S, params: P): void
}
/** Until cycle 17. */ export interface Command<P = unknown> {
  type: string
  params: P
  description: string
}
/** Until cycle 80. */ export interface LegacyCoalescing {
  coalesceWith?(previous: Command): Command | null
}

// core/commands/command-registry.ts
export interface CommandRegistrar<S, Map> {
  register<Type extends keyof Map & string>(
    type: Type,
    handler: CommandHandler<S, Map[Type]>,
  ): unknown
}
export class CommandRegistry<S, Map> implements CommandRegistrar<S, Map> {
  register<Type extends keyof Map & string>(type: Type, handler: CommandHandler<S, Map[Type]>): this
  /** Until cycle 17. */ registerUntyped<P>(type: string, handler: CommandHandler<S, P>): this
  handlerFor<Type extends keyof Map & string>(type: Type): CommandHandler<S, Map[Type]> | undefined
  types(): (keyof Map & string)[]
}

// core/commands/project-command-map.ts
export interface ProjectCommandMap
  extends WallCommands, OpeningCommands /* one part for each handler file */ {}
export type ProjectCommandType = keyof ProjectCommandMap
export type ProjectCommand<Type extends ProjectCommandType = ProjectCommandType> = CommandOf<
  ProjectCommandMap,
  Type
>

// core/commands/document-patch.ts
export type SliceValue =
  | { readonly present: true; readonly value: unknown }
  | { readonly present: false }
export interface SliceChange {
  readonly key: string
  readonly before: SliceValue
  readonly after: SliceValue
}
export type DocumentPatch = readonly SliceChange[]
export function patchBetween(before: object, after: object): DocumentPatch // keys whose values differ by identity
export function restoreBefore(root: object, patch: DocumentPatch): void
export function restoreAfter(root: object, patch: DocumentPatch): void
export function mergedPatch(older: DocumentPatch, newer: DocumentPatch): DocumentPatch

// core/commands/inverse-capture.ts
export function recordAssignments<S extends object>(root: S): { state: S; patch(): DocumentPatch }

// core/commands/history-entry.ts
export interface HistoryEntry {
  readonly description: string
  readonly commands: readonly ProjectCommand[]
  readonly patch: DocumentPatch
  readonly changes: ChangeSet
}

// core/elements/element-store.ts
export type FloorListKey =
  | 'walls'
  | 'underlays'
  | 'openings'
  | 'dimensions'
  | 'furniture'
  | 'roofs'
  | 'porches'
export type ElementStore =
  | { readonly floorList: FloorListKey }
  | { readonly projectList: 'stairs' | 'chimneys' }
// core/elements/element-kind.ts: ElementKind gains `readonly store?: ElementStore`

// core/commands/change-set.ts
export type ProjectPart =
  | 'meta'
  | 'roomRecords'
  | 'palettes'
  | 'paint'
  | 'site'
  | 'environmentScenes'
  | 'openingLight'
  | 'extensions'
export interface IdChanges {
  readonly created: readonly string[]
  readonly changed: readonly string[]
  readonly removed: readonly string[]
}
export interface ChangeSet {
  readonly created: readonly ElementRef[]
  readonly changed: readonly ElementRef[]
  readonly removed: readonly ElementRef[]
  readonly floors: IdChanges
  readonly parts: readonly ProjectPart[]
}
export const NO_CHANGES: ChangeSet
export function isEmptyChangeSet(changes: ChangeSet): boolean
export function reverseChangeSet(changes: ChangeSet): ChangeSet

// core/commands/changes-between.ts
export function changesBetween(
  before: Partial<Project>,
  after: Partial<Project>,
  kinds: ElementKindRegistry,
): ChangeSet
export function projectChangeReader(kinds: ElementKindRegistry): (patch: DocumentPatch) => ChangeSet

// core/model/rejection.ts
export interface RuleDetails
  extends LengthRuleDetails, RoofRuleDetails /* one part for each area */ {}
export type RuleName = keyof RuleDetails
export type Rejection<Name extends RuleName = RuleName> = {
  [N in Name]: { readonly rule: N; readonly message: string; readonly detail: RuleDetails[N] }
}[Name]
// core/model/require-rule.ts
export class RuleError extends Error {
  readonly rejection: Rejection
}
export function requireRule(holds: boolean, rule: RuleName, message: string): void
// core/commands/rejection-of.ts
export function rejectionOf(error: unknown): Rejection | null

// core/commands/dispatch-outcome.ts
export type DispatchOutcome =
  | { readonly status: 'applied'; readonly changes: ChangeSet }
  | { readonly status: 'unchanged' }
  | { readonly status: 'rejected'; readonly rejection: Rejection } // from cycle 37

// core/commands/dispatcher.ts
export interface DispatcherOptions {
  maxHistory?: number
  readChanges?: (patch: DocumentPatch) => ChangeSet
}
export class Dispatcher<S extends object, Map> {
  dispatch(command: CommandOf<Map>): DispatchOutcome
  transact(description: string, commands: readonly CommandOf<Map>[]): DispatchOutcome
  begin(description: string): OpenTransaction<Map>
  undo(): DispatchOutcome
  redo(): DispatchOutcome
  canUndo(): boolean
  canRedo(): boolean
  history(): readonly HistoryEntry[]
  committed(): Readonly<S> // a shallow copy taken at `begin` while a transaction is open, else the root
}
// core/commands/open-transaction.ts
export interface OpenTransaction<Map> {
  dispatch(command: CommandOf<Map>): DispatchOutcome
  replace(commands: readonly CommandOf<Map>[]): DispatchOutcome
  commit(): DispatchOutcome
  discard(): DispatchOutcome // `applied` with the changes back to the committed document, or `unchanged`
  isOpen(): boolean
}

// core/scene/scene-graph-deriver.ts
export interface SceneGraphDeriver {
  derive(project: Project): SceneGraph
  invalidate(changes: ChangeSet): void
}
export function createSceneGraphDeriver(kinds: ElementKindRegistry): SceneGraphDeriver

// session/editor-session/session-change.ts
export interface SessionChange {
  readonly working: ChangeSet
  readonly committed: ChangeSet | null
}
// session/editor-session/transaction.ts
export interface Transaction {
  dispatch(command: ProjectCommand): DispatchOutcome
  replace(commands: readonly ProjectCommand[]): DispatchOutcome
  commit(): DispatchOutcome
  discard(): void
  isOpen(): boolean
}
// session/editor-session/editor-session.ts
export interface EditorSession {
  dispatch(command: ProjectCommand): DispatchOutcome
  transact(description: string, commands: readonly ProjectCommand[]): DispatchOutcome
  beginTransaction(description: string): Transaction
  undo(): DispatchOutcome
  redo(): DispatchOutcome
  canUndo(): boolean
  canRedo(): boolean
  getProject(): Readonly<Project>
  getCommittedProject(): Readonly<Project>
  getSceneGraph(): SceneGraph
  subscribe(listener: (change: SessionChange) => void): () => void
}

// core/model/rule-breaks-of.ts
export interface RuleBreak {
  readonly rule: RuleName
  readonly message: string
  readonly elements: readonly ElementRef[]
}
export function ruleBreaksOf(project: Project): readonly RuleBreak[]

// editor/plan/drag-transaction.ts
export interface DragTransaction {
  update(commands: readonly ProjectCommand[]): DispatchOutcome // opens on the first call, then replaces
  commit(): DispatchOutcome
  cancel(): void
  isActive(): boolean
}
export function createDragTransaction(session: EditorSession, description: string): DragTransaction
// editor/commands/use-field-transaction.ts
export function useFieldTransaction(description: string): {
  change(command: ProjectCommand): DispatchOutcome
  commit(): void
  cancel(): void
}
```

## Cycles

Every row is one red, green, blue cycle. "Layer" is the layer of the production files; a row that names two layers says why.

### #1451 Type the structure commands with a command map

| #   | Behavior                                                                                                                                                                   | Test files                                                                               | Production files                                                                                                                                                                                                                                                                          | Layer   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1   | A command of a map narrows its parameters by its type: a literal with a wrong or missing parameter, or with a type the map lacks, does not compile                         | `core/commands/command-of.test.ts`                                                       | `core/commands/command.ts`                                                                                                                                                                                                                                                                | core    |
| 2   | The registry's `register` accepts only a type of its map with that type's handler; `registerUntyped` keeps the old behavior; `handlerFor` and `types` are typed by the map | `core/commands/command-registry.test.ts`                                                 | `core/commands/command-registry.ts`, `core/commands/dispatcher.ts` (second type parameter), `core/commands/project-command-map.ts` (empty map), every file under `core/commands/handlers/` (`.register(` to `.registerUntyped(`), `core/commands/room-record-binding.ts`, `core/index.ts` | core    |
| 3   | A wall command with wrong or missing parameters does not compile, and `registerWallCommands` registers through `register`                                                  | `core/commands/project-command-map-structure.test.ts` (new `describe`)                   | `core/commands/handlers/wall-commands.ts`, `core/commands/project-command-map.ts`                                                                                                                                                                                                         | core    |
| 4   | The same for the opening and opening light commands                                                                                                                        | same file                                                                                | `core/commands/handlers/opening-commands.ts`, `opening-light-commands.ts`, `project-command-map.ts`                                                                                                                                                                                       | core    |
| 5   | The same for the room commands                                                                                                                                             | same file                                                                                | `core/commands/handlers/room-commands.ts`, `project-command-map.ts`                                                                                                                                                                                                                       | core    |
| 6   | The same for the floor and project commands; a creator that coalesces returns its typed command with `LegacyCoalescing`                                                    | same file                                                                                | `core/commands/handlers/project-commands.ts`, `core/commands/command.ts`, `project-command-map.ts`                                                                                                                                                                                        | core    |
| 7   | The same for the dimension and transform commands                                                                                                                          | same file                                                                                | `core/commands/handlers/dimension-commands.ts`, `transform-commands.ts`, `project-command-map.ts`                                                                                                                                                                                         | core    |
| 8   | The session's `dispatch` accepts a typed command and still accepts an untyped one                                                                                          | `session/editor-session/editor-session.test.ts` (type-level cases)                       | `session/editor-session/editor-session.ts`, `session/handle/refuse-edits-after-close.ts`, `session/flows/rename-project.ts`                                                                                                                                                               | session |
| 9   | No call site of a moved command annotates or casts to the untyped `Command`: `dimension-tool.ts` and `move-drag.ts` carry `ProjectCommand<Type>`                           | `editor/plan/dimension-tool.test.ts`, `editor/plan/move-drag.test.ts` (type-level cases) | `editor/plan/dimension-tool.ts`, `editor/plan/move-drag.ts`, other editor files only where the typecheck fails                                                                                                                                                                            | editor  |

Done for #1451: the existing command, undo, and redo tests pass with no change to an expectation.

### #1452 Remove untyped command dispatch

| #   | Behavior                                                                                                                                                                     | Test files                                                                                             | Production files                                                                                                                                                                                                                                        | Layer         |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| 10  | Furniture commands with wrong parameters do not compile                                                                                                                      | `core/commands/project-command-map-contents.test.ts` (new `describe` in each of cycles 10 to 15)       | `core/commands/handlers/furniture-commands.ts`, `furniture-elevation-and-fit-commands.ts`, `project-command-map.ts`                                                                                                                                     | core          |
| 11  | The same for the stair and chimney commands                                                                                                                                  | same file                                                                                              | `core/commands/handlers/stair-commands.ts`, `chimney-commands.ts`, `project-command-map.ts`; `editor/plan/place-stair.ts`, `move-stair.ts` (annotations)                                                                                                | core, editor  |
| 12  | The same for the underlay commands; `underlay-menu-panel.tsx` dispatches with no cast                                                                                        | same file, `editor/plan/underlay-menu-panel.test.tsx`                                                  | `core/commands/handlers/underlay-commands.ts`, `project-command-map.ts`; `editor/plan/underlay-menu-panel.tsx`, `underlay-move-drag.ts`                                                                                                                 | core, editor  |
| 13  | The same for the roof and porch commands                                                                                                                                     | same file                                                                                              | `core/commands/handlers/roof-commands.ts`, `roof-command-handlers.ts`, `porch-commands.ts`, `porch-command-handlers.ts`, `project-command-map.ts`                                                                                                       | core          |
| 14  | The same for the paint, palette, site, environment scene, and entrance commands                                                                                              | same file                                                                                              | `core/commands/handlers/paint-commands.ts`, `palette-commands.ts`, `site-commands.ts`, `environment-scene-commands.ts`, `entrance-commands.ts`, `project-command-map.ts`                                                                                | core          |
| 15  | `elements/remove` and `elements/translate` are typed entries                                                                                                                 | same file                                                                                              | `core/commands/handlers/element-commands.ts`, `project-command-map.ts`                                                                                                                                                                                  | core          |
| 16  | The command samples are keyed by the map, so a command with no sample does not compile, and the sample keys equal `registry.types()`                                         | `core/commands/testing/command-samples.test.ts`                                                        | `core/commands/testing/command-samples.ts`, `floor-command-samples.ts`, `project-command-samples.ts`, `sample-results.ts`                                                                                                                               | core          |
| 17  | `dispatch` takes only a `ProjectCommand`: a wrong literal at the call does not compile, `registerUntyped` and the untyped `Command` are gone, and no fixture casts a command | `core/commands/dispatcher.test.ts`, `session/editor-session/editor-session.test.ts` (type-level cases) | `core/commands/command.ts`, `command-registry.ts`, `dispatcher.ts`, `room-record-binding.ts`; `session/editor-session/editor-session.ts`, `session/handle/refuse-edits-after-close.ts`; `editor/plan/authoring-tool-handlers-test-fixtures.ts` (in RED) | core, session |

Cycle 17 keeps `LegacyCoalescing`, which now names its parameter `previous: ProjectCommand`. Toy-state dispatcher tests declare a small map of their own in the RED commit.

### #1453 Make undo steps plain data

| #   | Behavior                                                                                                                                                                                                  | Test files                                                                                                                                                                             | Production files                                                                            | Layer |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ----- |
| 18  | Recording a handler's assignments gives a list of slice changes with the value before and after; a key first absent is `present: false`; a key assigned back to its first value is left out               | `core/commands/inverse-capture.test.ts`                                                                                                                                                | `core/commands/inverse-capture.ts`, `core/commands/document-patch.ts`                       | core  |
| 19  | `restoreBefore` and `restoreAfter` assign or delete each key of a patch; `mergedPatch` takes each key's `before` from the older patch and its `after` from the newer; `patchBetween` lists differing keys | `core/commands/document-patch.test.ts`                                                                                                                                                 | `core/commands/document-patch.ts`                                                           | core  |
| 20  | For every command sample, the newest history entry holds only data: it equals its structured clone and holds no function, also for a command that coalesces                                               | `core/commands/history-entry-is-data.test.ts`                                                                                                                                          | `core/commands/dispatcher.ts`, `core/commands/history-entry.ts`, `core/commands/history.ts` | core  |
| 21  | For every command sample, undo then redo gives a document whose every top-level slice is the same object as after the first dispatch; the handler runs once                                               | `core/commands/redo-restores-the-same-document.test.ts`, `core/commands/commands-are-repeatable.test.ts` (pins: a command applied to two copies of one document gives equal documents) | `core/commands/dispatcher.ts`, `core/commands/history.ts`                                   | core  |
| 22  | Two coalescing commands in a row are one entry whose undo restores the state before the first and whose redo restores the state after the second                                                          | `core/commands/dispatcher-history.test.ts`, `core/commands/dispatcher.test.ts` (pins: a handler that throws leaves the document, the history, and the redo stack as they were)         | `core/commands/dispatcher.ts`, `core/commands/history.ts`                                   | core  |

`HistoryEntry.changes` is `NO_CHANGES` until cycle 27 fills it; cycle 20 creates `core/commands/change-set.ts` with the type and that constant only. The blue step of cycle 22 removes the stale comment about persisted history and the `CapturedInverse` closure type.

### #1454 Report a change set with every history step

| #   | Behavior                                                                                                                                                                                                                               | Test files                                                                                                                             | Production files                                                                                                                                                                                     | Layer           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| 23  | Each built-in kind except the room kind names the list that stores its elements, and for the sample project that list holds the elements of the kind                                                                                   | `core/elements/element-store.test.ts`                                                                                                  | `core/elements/element-store.ts`, `core/elements/element-kind.ts`, `core/elements/project-slices.ts`, the nine `core/scene/*-kind.ts` files with stored elements                                     | core            |
| 24  | `changesBetween` lists the elements of a floor list as created, changed, or removed, by id and object identity; an element that is the same object is not listed                                                                       | `core/commands/changes-between.test.ts`                                                                                                | `core/commands/changes-between.ts`, `core/commands/change-set.ts`                                                                                                                                    | core            |
| 25  | It does the same for stairs and chimneys; an element that keeps its id and moves to another floor is `changed`; a floor that is created or removed lists itself and each of its elements; a floor whose own fields differ is `changed` | `core/commands/changes-between-floors.test.ts`                                                                                         | `core/commands/changes-between.ts`, `core/commands/floor-changes.ts`                                                                                                                                 | core            |
| 26  | It lists a part only when its content differs: a new array with the same items, or a new record with the same values, is no change; `reverseChangeSet` swaps created and removed; `isEmptyChangeSet` is true for no entries            | `core/commands/changes-between-parts.test.ts`, `core/commands/change-set.test.ts`                                                      | `core/commands/changes-between.ts`, `core/commands/part-changes.ts`, `core/commands/change-set.ts`                                                                                                   | core            |
| 27  | `dispatch` returns `applied` with the change set, and the history entry holds it; for one command of each handler file the created, changed, and removed references are the expected ones                                              | `core/commands/dispatch-outcome.test.ts`, `core/commands/handlers/change-set-of-each-handler-file.test.ts`                             | `core/commands/dispatcher.ts`, `core/commands/dispatch-outcome.ts`, `core/commands/changes-between.ts` (`projectChangeReader`), `core/commands/testing/sample-results.ts`                            | core            |
| 28  | A command whose change set is empty returns `unchanged`: no history entry, the redo stack kept, and every top-level slice the same object as before                                                                                    | `core/commands/dispatch-unchanged.test.ts`                                                                                             | `core/commands/dispatcher.ts`                                                                                                                                                                        | core            |
| 29  | `undo` returns `applied` with the reverse of the entry's change set, `redo` returns the change set itself, and each returns `unchanged` with nothing to do                                                                             | `core/commands/undo-redo-outcome.test.ts`                                                                                              | `core/commands/dispatcher.ts`, `core/commands/history.ts`; `session/editor-session/editor-session.ts` (reads `status` so that its own boolean is unchanged in this cycle)                            | core, session   |
| 30  | The session's `dispatch` returns the outcome, a subscriber receives `{ working, committed }` with the command's change set in both, and an `unchanged` command tells no subscriber                                                     | `session/editor-session/editor-session-changes.test.ts`                                                                                | `session/editor-session/editor-session.ts`, `session/editor-session/session-change.ts`, `session/handle/refuse-edits-after-close.ts`, `session/index.ts`                                             | session         |
| 31  | The session's `undo` and `redo` return outcomes; the undo and redo commands of the editor and the wall run's step back read `status`                                                                                                   | `session/editor-session/editor-session-changes.test.ts`, `editor/commands/editor-commands.test.ts`, `editor/plan/use-wall-run.test.ts` | `session/editor-session/editor-session.ts`, `session/handle/refuse-edits-after-close.ts`; `editor/commands/editor-commands.ts`, `editor/plan/use-wall-run.ts`, `editor/plan/dispatch-wall-vertex.ts` | session, editor |
| 32  | Bridge hooks keep working with a listener that receives an argument, and the selection follower ignores a change that names no room input                                                                                              | `bridge/selection/room-selection-follower.test.ts`                                                                                     | `bridge/selection/room-selection-follower.ts`                                                                                                                                                        | bridge          |

After close, the refused edit returns `unchanged` in this pull request; cycle 45 turns it into a rejection. Cycle 31 deletes the work-around in `dispatch-wall-vertex.ts` only if its test still passes without it.

### #1455 Invalidate the scene graph caches from the change set

| #   | Behavior                                                                                                                                                                                                         | Test files                                                                                                                           | Production files                                        | Layer   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- | ------- |
| 33  | A deriver told that a floor's own fields changed derives fresh wall, room, opening, and furniture nodes for that floor, and leaves the nodes of another floor identical by reference                             | `core/scene/scene-graph-deriver-invalidate.test.ts`; the 27 callers destructure `derive` (RED retrofit)                              | `core/scene/scene-graph-deriver.ts`, `core/index.ts`    | core    |
| 34  | The session passes the `working` change set of every notification to its deriver: after a ceiling height command the cached scene graph gives the new wall height, and an unrelated wall node keeps its identity | `session/editor-session/editor-session-scene-cache.test.ts`, `tests/performance/scene-rebuild-counts.test.ts` (unchanged, must hold) | `session/editor-session/editor-session.ts`              | session |
| 35  | Only `session/` builds a stateful deriver in production code                                                                                                                                                     | `tests/architecture/one-stateful-deriver.test.ts`                                                                                    | none expected; any offender moves to `deriveSceneGraph` | tests   |

The blue step of cycle 33 removes the hand comparisons of `defaultCeilingHeight` from the cache entries. The comparisons of the host wall and of the plan geometry's rooms stay. `scene-graph-deriver-wall-height.test.ts` and `scene-graph-deriver-floor-id.test.ts` call `invalidate` from the RED commit on.

### #1460 Reject commands with a typed rule name

| #   | Behavior                                                                                                                                                                                                                                        | Test files                                                                                                                                                                | Production files                                                                                                                                                                                                                      | Layer         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| 36  | A rule error carries a rejection with a rule name, a message, and detail; `rejectionOf` gives it back, maps an `InvalidLengthError` to `length/positive` or `length/non-negative` with `{ label, valueMm }`, and gives null for any other error | `core/model/require-rule.test.ts`, `core/commands/rejection-of.test.ts`                                                                                                   | `core/model/rejection.ts`, `core/model/require-rule.ts`, `core/commands/rejection-of.ts`                                                                                                                                              | core          |
| 37  | A command that breaks a rule returns `rejected` with the rejection: the document, the history, and the redo stack are as they were; any other error is still thrown wrapped; every length rule of the handlers returns its name                 | `core/commands/dispatch-rejected.test.ts`, `core/commands/testing/rule-breaking-samples.ts` (the typed table and its sweep `core/commands/rule-breaking-samples.test.ts`) | `core/commands/dispatcher.ts`, `core/commands/dispatch-outcome.ts`                                                                                                                                                                    | core          |
| 38  | The session returns the rejection and tells no subscriber                                                                                                                                                                                       | `session/editor-session/editor-session-rejection.test.ts`                                                                                                                 | `session/editor-session/editor-session.ts`                                                                                                                                                                                            | session       |
| 39  | Each roof rule returns its name                                                                                                                                                                                                                 | `core/commands/rule-breaking-samples.test.ts` with new samples (the same in cycles 40 to 42)                                                                              | `core/roof/roof-rules.ts`, `core/commands/handlers/roof-command-handlers.ts`, `core/model/rejection.ts`                                                                                                                               | core          |
| 40  | Each convex loop rule and each porch rule returns its name                                                                                                                                                                                      | same                                                                                                                                                                      | `core/geometry/convex-loop-rules.ts`, `core/porch/porch-rules.ts`, `core/commands/handlers/porch-command-handlers.ts`, `core/model/rejection.ts`                                                                                      | core          |
| 41  | Each chimney measure rule, the translate rule, and the missing floor rule returns its name                                                                                                                                                      | same                                                                                                                                                                      | `core/commands/handlers/chimney-commands.ts`, `element-commands.ts`, `require-floor.ts`, `core/model/rejection.ts`                                                                                                                    | core          |
| 42  | `checkNumber` takes a rule name, and no call site uses the two-argument `requireRule`                                                                                                                                                           | same, `core/model/require-rule.test.ts` (type-level case)                                                                                                                 | `core/model/require-rule.ts` and any call site left                                                                                                                                                                                   | core          |
| 43  | A length field, the pitch field, and the porch inspector show the message of a rejected outcome and keep the entry unsaved; a failed underlay placement reads its outcome                                                                       | `editor/plan/rejection-message.test.ts`, `editor/plan/length-field.test.tsx`, `editor/elements/pitch-field.test.tsx`, `editor/elements/porch/porch-inspector.test.tsx`    | `editor/plan/rejection-message.ts` (replaces `length-rejection-message.ts`), `editor/plan/length-field.tsx`, `editor/elements/pitch-field.tsx`, `editor/elements/porch/porch-inspector.tsx`, `editor/plan/use-load-underlay-image.ts` | editor        |
| 44  | No file in `editor/` reads the `cause` of an error                                                                                                                                                                                              | `tests/architecture/editor-reads-no-error-cause.test.ts`                                                                                                                  | any offender left                                                                                                                                                                                                                     | tests, editor |
| 45  | An edit after the handle closed returns `rejected` with `session/closed` and still raises the `edit-refused-after-close` notice once                                                                                                            | `session/handle/document-handle-refuse-edits.test.ts`                                                                                                                     | `session/handle/refuse-edits-after-close.ts`, `core/model/rejection.ts`                                                                                                                                                               | session, core |
| 46  | The rule `rule/unnamed` does not exist: the overload is gone and every rule name has a sample that returns it                                                                                                                                   | `core/model/require-rule.test.ts` (type-level case), `core/commands/rule-breaking-samples.test.ts`                                                                        | `core/model/require-rule.ts`, `core/model/rejection.ts`                                                                                                                                                                               | core          |

The plain errors of section 10.3 (unregistered kind, duplicate id, missing room record, unknown furniture fit) stay faults. Cycle 37 pins one of them as thrown.

### #1456 Group commands into transactions in the session

| #   | Behavior                                                                                                                                                                                                                                                                                                                           | Test files                                                                                                                                  | Production files                                                                                                                                                                                | Layer      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 47  | Three commands dispatched in an open transaction change the root and add no history entry; commit adds one entry with the three commands, the folded patch, and the total change set; one undo restores the document before the first                                                                                              | `core/commands/dispatcher-transaction.test.ts`                                                                                              | `core/commands/dispatcher.ts`, `core/commands/open-transaction.ts`                                                                                                                              | core       |
| 48  | Discard restores every slice to the same object as before `begin`, returns the changes back, and leaves the history and the redo stack as they were; a transaction that ends where it began commits as `unchanged`                                                                                                                 | `core/commands/dispatcher-transaction-discard.test.ts`                                                                                      | `core/commands/open-transaction.ts`                                                                                                                                                             | core       |
| 49  | `replace` makes the given commands the whole content, starting from the committed document, and returns the change set from the previous working document to the new one                                                                                                                                                           | `core/commands/dispatcher-transaction-replace.test.ts`                                                                                      | `core/commands/open-transaction.ts`                                                                                                                                                             | core       |
| 50  | `committed()` is the root when nothing is open and a copy that no step changes while a transaction is open; `transact` applies a group as one entry                                                                                                                                                                                | `core/commands/dispatcher-committed-document.test.ts`, `core/commands/dispatcher-transact.test.ts`                                          | `core/commands/dispatcher.ts`, `core/commands/open-transaction.ts`                                                                                                                              | core       |
| 51  | A plain dispatch, a second `begin`, `undo`, and `redo` each commit the open transaction first; undo then removes it and redo brings it back; the ended handle reports `isOpen()` false and rejects a step with `session/transaction-ended`                                                                                         | `core/commands/dispatcher-transaction-interrupted.test.ts`                                                                                  | `core/commands/dispatcher.ts`, `core/commands/open-transaction.ts`, `core/model/rejection.ts`                                                                                                   | core       |
| 52  | In the session, a step is visible through `getProject` and `getSceneGraph`, and a subscriber receives its change set as `working` with `committed` null; commit sends an empty `working` and the total as `committed`; three steps are undone by one undo; a step rebuilds the 3D groups of the baseline, and commit rebuilds none | `session/editor-session/editor-session-transaction.test.ts`, `tests/performance/transaction-step-counts.test.ts`                            | `session/editor-session/editor-session.ts`, `session/editor-session/transaction.ts`, `session/index.ts`                                                                                         | session    |
| 53  | `getCommittedProject` returns the document without the open transaction; discard sends the changes back as `working` with `committed` null                                                                                                                                                                                         | `session/editor-session/editor-session-committed.test.ts`                                                                                   | `session/editor-session/editor-session.ts`, `session/editor-session/transaction.ts`                                                                                                             | session    |
| 54  | `session.transact` applies a group as one undo step with one notification                                                                                                                                                                                                                                                          | `session/editor-session/editor-session-transact.test.ts`                                                                                    | `session/editor-session/editor-session.ts`                                                                                                                                                      | session    |
| 55  | A rejected step leaves the transaction open with its earlier steps; a `replace` with a rejected command keeps the content it had                                                                                                                                                                                                   | `core/commands/dispatcher-transaction-rejection.test.ts`, `session/editor-session/editor-session-transaction.test.ts`                       | `core/commands/open-transaction.ts`                                                                                                                                                             | core       |
| 56  | A `transact` with a rejected command restores the document, adds no entry, tells no subscriber, and returns the rejection                                                                                                                                                                                                          | `core/commands/dispatcher-transact.test.ts`, `session/editor-session/editor-session-transact.test.ts`                                       | `core/commands/dispatcher.ts`                                                                                                                                                                   | core       |
| 57  | The unsaved-changes mark and autosave count only a change to the committed document: a discarded transaction leaves the mark as it was, a step reports nothing as pending, and an autosave that fires while a transaction is open stores none of its steps                                                                         | `session/handle/session-mark.test.ts`, `session/autosave/create-autosave-transaction.test.ts`                                               | `session/handle/session-mark.ts`, `session/autosave/create-autosave.ts`, `session/autosave/autosave-write.ts`                                                                                   | session    |
| 58  | Closing the handle commits an open transaction before the last write; after close, `transact` and `beginTransaction` are refused with `session/closed`                                                                                                                                                                             | `session/handle/document-handle-close-transaction.test.ts`, `session/handle/document-handle-refuse-edits.test.ts`                           | `session/handle/document-handle.ts`, `session/handle/refuse-edits-after-close.ts`                                                                                                               | session    |
| 59  | The project record and the archive export read the committed document; the list of used assets reads the working one                                                                                                                                                                                                               | `session/handle/handle-record-transaction.test.ts`, `session/flows/export-archive-transaction.test.ts`, `session/flows/asset-users.test.ts` | `session/handle/handle-record.ts`, `session/flows/export-archive.ts`                                                                                                                            | session    |
| 60  | In `session/` and `app/`, only the files on a short list call `getProject`; every export action reads the committed document                                                                                                                                                                                                       | `tests/architecture/committed-document-readers.test.ts`, `app/use-export-actions.test.ts`                                                   | `app/use-export-actions.ts`, `app/card-export.ts`, `app/owner-memory.ts`; the list names `session/flows/asset-users.ts`, `app/app.tsx`, `app/projects-screen.tsx`, `app/use-workspace-state.ts` | app, tests |

Not a cycle, in the same pull request as a `build:` commit: `scripts/performance/report-times.mjs` gains a row for the command layer's share of a step (dispatch, patch, change set, transaction bookkeeping) on the reference project. Nothing gates it. None of the session tests of this section imports React. The blue step of cycle 60 adds the line on transactions to `ARCHITECTURE.md`.

### #1457 Show move and wall drags live in every view

| #   | Behavior                                                                                                                                                                                                                                                    | Test files                                                                                         | Production files                                                                                      | Layer  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------ |
| 61  | A drag transaction opens on its first update and replaces its content on each later one; commit leaves one history entry and cancel leaves none; after another write ended it, `isActive()` is false and an update changes nothing                          | `editor/plan/drag-transaction.test.ts`                                                             | `editor/plan/drag-transaction.ts`                                                                     | editor |
| 62  | During a selection move, past the threshold and before release, the session's document holds the moved elements; Escape and pointer cancel leave no history entry; release leaves exactly one; an arrow-key nudge during the drag is part of the same entry | `editor/plan/use-selection-move-live.test.ts`                                                      | `editor/plan/use-selection-move.ts`, `editor/plan/move-drag.ts`                                       | editor |
| 63  | The plan draws a selection move from the working document and no longer draws a preview of it                                                                                                                                                               | `editor/plan/use-selection-move-drag.test.ts`, the plan overlay test that covers the move preview  | `editor/plan/use-selection-move.ts`, the overlay file that draws the move preview                     | editor |
| 64  | During a wall endpoint drag, the plan primitives, the scene graph, and the inspector's length field give the same length before release; Escape leaves no entry and release leaves one; an autosave during the drag stores the wall as it was               | `editor/plan/use-wall-editing-live.test.tsx`, `tests/cross-layer/wall-drag-in-every-view.test.tsx` | `editor/plan/use-wall-editing.ts`, its preview overlay                                                | editor |
| 65  | The same for a wall body drag                                                                                                                                                                                                                               | `editor/plan/use-wall-press-drag-live.test.tsx`                                                    | `editor/plan/use-wall-press-drag.ts`, its preview overlay                                             | editor |
| 66  | A drag ends when its tool is put away or the active floor changes: an unfinished drag is discarded. On the reference project a drag step rebuilds and redraws what the baselines give, and the plan redraws before the 3D view updates                      | `editor/plan/drag-ends-with-its-tool.test.tsx`, `tests/performance/drag-step-counts.test.ts`       | `editor/plan/drag-transaction.ts`, the hooks of cycles 62, 64, and 65 where they hold the transaction | editor |

Each drag keeps calling its clamp functions before every update. If a count in cycle 66 moves, the pull request reports it with the reason and the baseline is refreshed with `UPDATE_PERFORMANCE_BASELINE=1` in a `test:` commit of that cycle's RED step.

### #1458 Show handle and underlay drags live in every view

| #   | Behavior                                                                                                                                                                 | Test files                                             | Production files                                                        | Layer         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ | ----------------------------------------------------------------------- | ------------- |
| 67  | During an opening move along its wall, the plan, the scene graph, and the inspector give the same position before release; Escape leaves no entry and release leaves one | `editor/plan/use-opening-editing-live.test.tsx`        | `editor/plan/use-opening-editing.ts`, its preview overlay               | editor        |
| 68  | The same for an opening resize, with the width                                                                                                                           | `editor/plan/use-opening-resizing-live.test.tsx`       | `editor/plan/use-opening-resizing.ts`, its preview overlay              | editor        |
| 69  | The same for a furniture drag, with the position                                                                                                                         | `editor/plan/use-furniture-editing-live.test.tsx`      | `editor/plan/use-furniture-editing.ts`, its preview overlay             | editor        |
| 70  | The same for a stair drag, with the position                                                                                                                             | `editor/plan/use-stair-editing-live.test.tsx`          | `editor/plan/use-stair-editing.ts`, `editor/plan/move-stair.ts`         | editor        |
| 71  | The same for an underlay drag; the underlay has no 3D node, so the test reads the plan and the underlay panel                                                            | `editor/plan/use-underlay-move-live.test.tsx`          | `editor/plan/use-underlay-move.ts`, `editor/plan/underlay-move-drag.ts` | editor        |
| 72  | No drag hook in `editor/plan/` calls `session.dispatch` or `session.transact`; each goes through a drag transaction                                                      | `tests/architecture/drags-run-in-transactions.test.ts` | any offender left                                                       | tests, editor |

### #1459 Group repeated field edits into one undo step

| #   | Behavior                                                                                                                                                                                                                                                                                     | Test files                                                                                                                                                                              | Production files                                                                                                                                                                                                     | Layer        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 73  | A field transaction opens on the first change and replaces its content on each later one; commit leaves one undo step, cancel leaves none, and two runs with a commit between them are two undo steps                                                                                        | `editor/commands/use-field-transaction.test.tsx`                                                                                                                                        | `editor/commands/use-field-transaction.ts`                                                                                                                                                                           | editor       |
| 74  | A scrub of a chimney measure in the inspector is one undo step, and Escape restores the value; `setChimney` has no `coalesceWith`                                                                                                                                                            | `editor/elements/chimney/chimney-inspector.test.tsx`, `core/commands/handlers/chimney-set-command.test.ts`                                                                              | `editor/elements/chimney/chimney-inspector.tsx`, `core/commands/handlers/chimney-commands.ts`                                                                                                                        | editor, core |
| 75  | The same for the roof pitch, overhang, and plate fields; `setRoofParameters` has no `coalesceWith`                                                                                                                                                                                           | `editor/elements/roof/roof-inspector.test.tsx`, `core/commands/handlers/set-roof-parameters.test.ts`                                                                                    | `editor/elements/roof/roof-inspector.tsx`, `editor/elements/pitch-field.tsx`, `core/commands/handlers/roof-commands.ts`                                                                                              | editor, core |
| 76  | The same for the porch parameter fields; `setPorchParameters` has no `coalesceWith`                                                                                                                                                                                                          | `editor/elements/porch/porch-inspector.test.tsx`, `core/commands/handlers/set-porch-parameters.test.ts`                                                                                 | `editor/elements/porch/porch-inspector.tsx`, `core/commands/handlers/porch-commands.ts`                                                                                                                              | editor, core |
| 77  | The same for the porch step fields; `setPorchSteps` has no `coalesceWith`                                                                                                                                                                                                                    | `editor/elements/porch/porch-steps-props.test.ts`, `core/commands/handlers/set-porch-steps.test.ts`                                                                                     | `editor/elements/porch/porch-steps-props.ts`, `core/commands/handlers/porch-commands.ts`                                                                                                                             | editor, core |
| 78  | Renaming a floor letter by letter is one undo step, and Escape restores the name; `renameFloor` has no `coalesceWith`                                                                                                                                                                        | `editor/shell/editor-shell.test.tsx`, `core/commands/handlers/project-commands.test.ts`                                                                                                 | `editor/shell/editor-shell.tsx` (or the floor name field it renders), `core/commands/handlers/project-commands.ts`                                                                                                   | editor, core |
| 79  | A stair drag is one undo step with no coalescing; a run of roof outline, porch outline, ceiling height, or elevation commands in one transaction is one undo step; `moveStair`, `setRoofOutline`, `setPorchOutline`, `setFloorCeilingHeight`, and `setFloorElevation` have no `coalesceWith` | `editor/plan/use-stair-editing-live.test.tsx`, `core/commands/coalescing-creators-in-a-transaction.test.ts`, the handler tests of the five creators (their coalescing cases go, in RED) | `core/commands/handlers/stair-commands.ts`, `roof-commands.ts`, `porch-commands.ts`, `project-commands.ts`                                                                                                           | core         |
| 80  | A command holds no function: a creator result with a function member does not compile, the dispatcher merges nothing, and `coalesceWith` appears nowhere under `core/commands/`                                                                                                              | `core/commands/command-of.test.ts` (type-level case), `tests/architecture/no-command-coalescing.test.ts`, `core/commands/dispatcher-history.test.ts` (the coalescing cases go, in RED)  | `core/commands/command.ts`, `core/commands/dispatcher.ts`, `core/commands/history.ts`, `core/commands/document-patch.ts` (`mergedPatch` goes if unused); delete `core/commands/handlers/coalesce-matching-params.ts` | core         |

`setRoofOutline`, `setPorchOutline`, `setFloorCeilingHeight`, and `setFloorElevation` have no caller in `editor/` today, so cycle 79 proves them at the dispatcher. A later handle drag for an outline takes a drag transaction.

### #1461 Make overlapping openings impossible

| #   | Behavior                                                                                                                                                                                                | Test files                                                                                                      | Production files                                                                                                                                                                                            | Layer  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 81  | Placing an opening that would share a stretch of its wall with another is rejected with `opening/no-overlap` and the ids of the openings in the way                                                     | `core/commands/handlers/opening-overlap-rule.test.ts`, `core/commands/testing/rule-breaking-samples.ts`         | `core/model/opening-overlap.ts`, `core/model/rejection.ts`, `core/commands/handlers/opening-commands.ts`                                                                                                    | core   |
| 82  | Moving an opening into another is rejected; of two stored openings that overlap, a move that clears the overlap is applied and a move that still overlaps is rejected                                   | same file                                                                                                       | `core/commands/handlers/opening-commands.ts`                                                                                                                                                                | core   |
| 83  | Resizing an opening, by its width or by one edge, into another is rejected                                                                                                                              | same file                                                                                                       | `core/commands/handlers/opening-commands.ts`                                                                                                                                                                | core   |
| 84  | A paste whose openings overlap on one wall, and a translate that would leave an opening over another, are rejected                                                                                      | `core/commands/handlers/transform-commands.test.ts`, `core/commands/handlers/element-translate-command.test.ts` | `core/commands/handlers/transform-commands.ts`, the opening kind's translate edit in `core/scene/opening-kind.ts`                                                                                           | core   |
| 85  | No path leaves two overlapping openings on one wall: pointer placement, pointer move, pointer resize, keyboard move, paste, and a direct dispatch; the editor clamps as before and shows no new refusal | `tests/cross-layer/no-overlapping-openings.test.tsx`                                                            | `editor/plan/use-opening-placement.ts`, `authoring-tool-handlers.ts`, `use-opening-editing.ts`, `use-opening-resizing.ts`, `opening-inspector.tsx`, only where a path does not yet call the shared function | editor |

### #1462 Enforce the remaining editor-only rules in handlers

Each cycle adds the rule name with its detail type, a sample in the typed table, the check in the handlers, and the editor caller's use of the same `core/` function. The first test file in each row is `core/commands/handlers/<area>-rules.test.ts` unless a file is named.

| #   | Rule                       | Handlers                                                       | Test files                                                                                    | Production files                                                                                                                                                                                                                             | Layer                 |
| --- | -------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| 86  | `opening/within-wall`      | place, move, resize, resize edge                               | `core/commands/handlers/opening-rules.test.ts`                                                | `core/topology/openings.ts`, `core/commands/handlers/opening-commands.ts`, `core/model/rejection.ts`; the opening drag hooks clamp with the same function                                                                                    | core, editor          |
| 87  | `opening/minimum-width`    | place, resize, resize edge                                     | same file                                                                                     | `core/topology/openings.ts`, `core/commands/handlers/opening-commands.ts`; `editor/plan/opening-inspector.tsx`                                                                                                                               | core, editor          |
| 88  | `opening/host-wall`        | place                                                          | same file                                                                                     | `core/commands/handlers/opening-commands.ts`                                                                                                                                                                                                 | core                  |
| 89  | `wall/minimum-length`      | add wall, move endpoint                                        | `core/commands/handlers/wall-rules.test.ts`                                                   | `core/model/wall-rules.ts`, `core/commands/handlers/wall-commands.ts`; `editor/plan/use-wall-editing.ts` and the wall tool handler in `authoring-tool-handlers.ts`                                                                           | core, editor          |
| 90  | `dimension/minimum-length` | add dimension                                                  | `core/commands/handlers/dimension-rules.test.ts`                                              | `core/model/dimension-rules.ts`, `core/commands/handlers/dimension-commands.ts`; `editor/plan/dimension-tool.ts`                                                                                                                             | core, editor          |
| 91  | `stair/floor-above`        | add stair                                                      | `core/commands/handlers/stair-rules.test.ts`                                                  | `core/model/floor-above.ts`, `core/commands/handlers/stair-commands.ts`; `editor/plan/place-stair.ts`                                                                                                                                        | core, editor          |
| 92  | `name/not-empty`           | rename project, rename floor, add and rename environment scene | `core/commands/handlers/name-rules.test.ts`                                                   | `core/model/name-rules.ts`, `core/commands/handlers/project-commands.ts`, `environment-scene-commands.ts`; `editor/shell/editor-shell.tsx`, `editor/environment/environment-scenes.tsx`; `session/flows/rename-project.ts` reads the outcome | core, editor, session |
| 93  | `underlay/calibration`     | calibrate underlay                                             | `core/commands/handlers/underlay-rules.test.ts`                                               | `core/geometry/calibration.ts`, `core/commands/handlers/underlay-commands.ts`; `editor/plan/use-underlay.ts`                                                                                                                                 | core, editor          |
| 94  | `underlay/opacity`         | set underlay opacity                                           | same file                                                                                     | `core/commands/handlers/underlay-commands.ts`; `editor/plan/underlay-panel.tsx`                                                                                                                                                              | core, editor          |
| 95  | `site/location`            | set site location, set north bearing                           | `core/commands/handlers/site-rules.test.ts`                                                   | `core/model/site-rules.ts`, `core/commands/handlers/site-commands.ts`; `editor/metadata/site-editor.tsx`                                                                                                                                     | core, editor          |
| 96  | `floor/height`             | set floor ceiling height, set floor elevation                  | `core/commands/handlers/floor-rules.test.ts`, `tests/architecture/rules-live-in-core.test.ts` | `core/commands/handlers/project-commands.ts`; the architecture test lists the functions of section 10.3 and fails when `editor/` holds a refusal of its own for one of them                                                                  | core, tests           |

The four tool habits of section 10.3 stay in `editor/` and are named in the architecture test's allow list with their reason.

### #1648 Report rule breaks when a project opens

| #   | Behavior                                                                                                                                                                                                                                                                                      | Test files                                                                                                               | Production files                                                                                                                                    | Layer   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 97  | `ruleBreaksOf` returns one break for two stored openings that overlap, with both references, and none for the sample project                                                                                                                                                                  | `core/model/rule-breaks-of.test.ts`                                                                                      | `core/model/rule-breaks-of.ts`                                                                                                                      | core    |
| 98  | It returns a break for each other document rule of section 10.3 that a stored document can break, with the references of the elements at fault                                                                                                                                                | `core/model/rule-breaks-of-each-rule.test.ts`                                                                            | `core/model/rule-breaks-of.ts`, the rule files of cycles 86 to 96 (a document-wide form beside each proposed-value form)                            | core    |
| 99  | Opening a document that breaks a rule succeeds, stores nothing, keeps the document as stored, keeps the list on the handle, and raises one `breaks-rules` notice; an edit to another element is applied, and an edit to an element at fault is applied only when it leaves that element valid | `session/handle/open-document-handle-rule-breaks.test.ts`, `tests/session/rule-breaking-document-stays-editable.test.ts` | `session/handle/open-document-handle.ts`, `session/handle/handle-types.ts`, `session/handle/handle-notices.ts`, `session/handle/document-handle.ts` | session |
| 100 | The application shows the `breaks-rules` notice once, with the count of breaks, through the notice path that shows the other handle notices                                                                                                                                                   | `app/use-handle-notices.test.ts`                                                                                         | `app/use-handle-notices.ts`                                                                                                                         | app     |

## After the last cycle of each pull request

1. `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build` with node v22 first on `PATH`.
2. `pnpm rgb:audit` on the branch range.
3. `/clean-code-review` and `/review` before landing.
4. For #1455, #1456, #1457, and #1458: read `pnpm perf:report` and put the scene update and plan redraw medians in the pull request text beside the baseline figures of section 12.
5. For #1456: refresh the knowledge graph entry for the session, since readers now split in two.

## Found on the way, not planned here

- Removing a floor checks only for chimneys, not for stairs, roofs, or the last floor. No sub-issue of #686 covers it.
- A paste does not check for id collisions.
- The issue text of #1450 counts 87 commands. The registry holds 89.
