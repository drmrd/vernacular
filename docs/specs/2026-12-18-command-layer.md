# The command layer

Date: 2026-12-18
Status: accepted; the owner ruled on the eight decisions of section 19 on 18 December 2026
Issues: #1450 (this specification and its plan), tracked by #686. It sets the design for #1451 to #1462 and #1648, and it is what the tool work of #691 (#1523 to #1528) builds on.
Decision record: ADR-0282 (undo steps as recorded replacements, change sets by comparison, and transactions in place of `coalesceWith`)

## 1. Purpose

The refactor round decided what the command layer should become and left the design to an area specification (`docs/specs/2026-11-14-architecture-refactor-round.md`, sections 5.3 and 8). Three decision records fix the direction: commands and undo steps are data and each command reports a change set (ADR-0176), an open transaction shows a change in progress (ADR-0177), and domain rules live in the handlers (ADR-0179). This is that specification.

Section 8 of the round leaves three things open: the names and signatures of the transaction, how handlers produce data inverses and change sets, and whether `coalesceWith` survives. This document answers them, and it sets the order in which the 89 registered commands and their call sites move so that `main` builds and passes after every step. The implementation plan is `docs/plans/2026-12-18-command-layer.md`.

## 2. What the code does today

Pointers are to `origin/main` at `e98dea8ab`.

### 2.1 Commands and handlers

A command is `{ type: string; params: P; description: string; coalesceWith? }` and a handler is `{ apply(state, params): void }` (`core/commands/command.ts`). The registry maps a type string to a handler and checks nothing at compile time (`core/commands/command-registry.ts`). Twenty files under `core/commands/handlers/` register 89 commands, and `registerAllProjectCommands` then wraps every handler so that a wall edit rebinds the room records inside the same command (`core/commands/room-record-binding.ts`).

Each handler file exports a type constant, a parameter interface, and a creator function for each command. Production code outside `core/` builds commands only through the creators. One call site casts: `editor/plan/underlay-menu-panel.tsx:24`.

### 2.2 Dispatch, undo, and redo

`Dispatcher.dispatch` returns nothing. It runs the handler against a recording proxy of the project root, and the proxy remembers the prior value of every top-level key the handler assigns (`core/commands/inverse-capture.ts`). The record is a `Map` inside a closure, and the history entry holds `{ command, inverse: { revert() } }`. Redo runs the command again. History holds 200 entries.

That has three effects.

- A history entry cannot be inspected, copied, or logged.
- A command that changes nothing still adds a history entry and clears the redo stack. Every handler that looks up a missing floor, wall, opening, stair, underlay, or furniture piece returns quietly, so a stale id costs the user an undo step. `editor/plan/dispatch-wall-vertex.ts:18-19` works around it for walls.
- A handler that throws is reverted, and the error is rethrown as `Error('Command "<type>" failed and was rolled back', { cause })`. A refused value and a program fault look the same to the caller.

### 2.3 The session

`createEditorSession` builds the dispatcher over one live project object (`session/editor-session/editor-session.ts`). `getProject()` returns that object. `subscribe` listeners take no argument, and the scene graph is derived again from the whole project after every change, with the deriver's caches deciding what is reused.

The readers of a session fall into two groups today, and nothing tells them apart:

- Views: the plan, the 3D view, the inspector, and the bridge hooks (41 `getProject` call lines in 33 editor files, four bridge hooks, and `useSceneGraph`).
- Writers of stored state: the autosave write (`session/autosave/autosave-write.ts:122`), the unsaved-changes mark (`session/handle/session-mark.ts`), the project record (`session/handle/handle-record.ts:90`), the archive export (`session/flows/export-archive.ts:47`), and the export actions in `app/`.

### 2.4 Grouping

Nothing groups commands. Ten commands carry `coalesceWith`, which merges a command into the previous history entry when the type and the target match: the chimney, stair, roof, and porch edits that an inspector field or a drag repeats, and three floor edits. A merged run has no end. Two separate scrubs of the same field merge into one undo step, and a scrub cannot be canceled.

A drag in the plan dispatches once, on release. Until then the 3D view and the inspector show the old state. A wall run dispatches one command for each segment, and Backspace steps back with `session.undo()` after checking, by the identity of the scene graph, that the newest history entry is still its own (`editor/plan/use-wall-run.ts`).

### 2.5 Rules

Handlers enforce about 50 rules through `requireRule` and `checkNumber` (`core/model/require-rule.ts`), which throw `RuleError`, and through `assertPositiveLength`, which throws `InvalidLengthError` (`core/units/length-bounds.ts`). The editor explains a refusal by reading `err.cause` (`editor/plan/length-rejection-message.ts`), in three callers. Every other dispatch site has no `try`, so a rule broken there reaches React as an exception.

Other rules exist only in the editor. The overlap rule for openings is the known one: `core/model/opening-overlap.ts` holds the function, five editor paths call it, and the handlers do not. Section 10.3 lists the rest.

### 2.6 Caches

The scene graph deriver caches each node in a `WeakMap` keyed by the source object (`core/scene/scene-graph-deriver.ts`). An object that keeps its identity while something it depends on changes would serve a stale node, which is how a wall once kept a stale height (#676). The fix compares `floorId` and `defaultCeilingHeight` by hand in each cache entry.

## 3. Goals and limits

Goals:

- A command with the wrong parameters does not compile.
- A history entry is plain data.
- Every change says what it changed, in element references.
- A change in progress is visible in every view, can be canceled, and is never saved half-finished.
- No caller can skip a rule, and a refusal is a value the caller reads, with the rule's name.
- Every sub-issue lands as a sequence of test-first steps, and `main` passes after each one.

Limits:

- The file format does not change. History is not saved (ADR-0176).
- Handlers keep their shape: `apply(state, params)`, assigning whole top-level slices. No handler is rewritten to produce patches by hand.
- The tool contract, the gesture primitive, and the keyboard router belong to #691. Section 13 says only what they can rely on.
- How a refusal or a report is shown to the user belongs to #692. Until it lands, the existing inline messages and handle notices carry them.
- One project in two windows and editing by more than one person are not built here. Section 14 shows that this design does not rule them out, which is the owner's condition (session layer specification, section 5.12, rule 5).

## 4. Commands and the command map

A command is plain data with three fields. The map gives each command type its parameters.

```ts
// core/commands/command.ts
/** A command of the map: one member for each type, so `type` narrows `params`. */
export type CommandOf<Map, Type extends keyof Map = keyof Map> = {
  [T in Type]: { readonly type: T; readonly params: Map[T]; readonly description: string }
}[Type]
```

Each handler file declares the part of the map it owns, next to its constants:

```ts
// core/commands/handlers/wall-commands.ts
export interface WallCommands {
  [ADD_WALL]: AddWallParams
  [MOVE_WALL_ENDPOINT]: MoveWallEndpointParams
  [SET_WALL_THICKNESS]: SetWallThicknessParams
}
```

One interface joins them, and two commands that claim the same type fail to compile there:

```ts
// core/commands/project-command-map.ts
export interface ProjectCommandMap extends WallCommands, OpeningCommands /* and the rest */ {}
export type ProjectCommand<Type extends keyof ProjectCommandMap = keyof ProjectCommandMap> =
  CommandOf<ProjectCommandMap, Type>
```

A creator returns `ProjectCommand<typeof ADD_WALL>`. The session takes `ProjectCommand`. The two generic commands, `elements/remove` and `elements/translate`, get entries like any other (descriptor specification, section 12.1).

Three rules keep a command usable as data.

1. A command holds no function.
2. Its parameters survive a structured clone.
3. A creator makes every new id, and a handler makes none. `addWall`, `pasteEntities`, and `roomTarget` already work this way so that redo reuses the ids. A test now holds it for every command: applied to two copies of one document, a command gives two equal documents.

## 5. Handlers and the registry

The registry takes its types from the map.

```ts
// core/commands/command-registry.ts
/** `apply` is a function property, so a handler that needs more parameters than its type carries does not compile. */
export interface RegisteredHandler<S, P> {
  readonly apply: (state: S, params: P) => void
}

export interface CommandRegistrar<S, Map> {
  register<Type extends keyof Map & string>(
    type: Type,
    handler: RegisteredHandler<S, Map[Type]>,
  ): unknown
}

export class CommandRegistry<S, Map> implements CommandRegistrar<S, Map> {
  register<Type extends keyof Map & string>(
    type: Type,
    handler: RegisteredHandler<S, Map[Type]>,
  ): this
  handlerFor<Type extends keyof Map & string>(type: Type): CommandHandler<S, Map[Type]> | undefined
  types(): (keyof Map & string)[]
}
```

A handler file registers through the narrow interface with its own part of the map, for example `registerWallCommands(registry: CommandRegistrar<Project, WallCommands>)`. The project's registry satisfies it, because `ProjectCommandMap` extends `WallCommands`. So a handler file never imports the joined map, and the joined map can import every handler file without a cycle.

A handler registered under a type the map lacks does not compile, and neither does a handler whose parameter type differs from the map's. The sample parameters in `core/commands/testing/command-samples.ts` become `{ [Type in keyof ProjectCommandMap]: (project: Project) => ProjectCommandMap[Type] }`, so a command with no sample fails to compile, and one run-time test compares the keys of the samples with `registry.types()` to catch a map entry that nothing registers.

The handler contract is unchanged: `apply(state, params)` assigns whole top-level slices of the project and mutates nothing in place (ADR-0005). The room record binding keeps wrapping every handler. Two additions:

- A handler checks its rules before it assigns anything, and breaks off by throwing the rule error of section 10.1. Throwing is the simplest way to leave a handler, and the dispatcher turns the error into a value.
- A handler that finds its target missing returns without assigning. The dispatcher reports that as `unchanged` (section 8), so it costs no undo step.

## 6. Undo steps as data

**Decision.** An undo step is the record of what the command replaced: for each top-level key it assigned or deleted, the value before and the value after. The recording proxy already gathers the first half. It now returns the record as data and no longer hides it in a closure.

```ts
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
```

```ts
// core/commands/history-entry.ts
export interface HistoryEntry<Commands = ProjectCommandMap> {
  readonly description: string
  /** One command, or the commands of a committed transaction in order. */
  readonly commands: readonly CommandOf<Commands>[]
  readonly patch: DocumentPatch
  readonly changes: ChangeSet
}
```

Undo assigns every `before`. Redo assigns every `after`; it does not run the handler again, so undo followed by redo gives the same document, object for object. A key whose value after the handler is identical to the value before is left out of the patch.

The values in a patch are the slices themselves, held by reference. Slices are immutable and share structure, so an entry costs a few references, as the closure did. A structured clone of an entry is larger, since it copies the slices, and nothing in this design clones the history. What the test of #1453 checks with a structured clone is that an entry holds only data.

History stays linear, bounded at 200 entries, and in memory for the session. The stale comment in `core/commands/dispatcher.ts` that says history is persisted goes.

The alternatives are in ADR-0282. In short: patches at the level of one element need code for each kind to put an element back in its place, and patches written by each handler are 89 chances to describe a change wrongly. The record of replaced slices is complete by construction, and an element-level patch can be worked out from it at any later time (section 14).

## 7. The change set

**Decision.** The dispatcher works out the change set by comparing the slices a command replaced, before against after. Handlers declare nothing.

```ts
// core/commands/change-set.ts
export interface ChangeSet {
  /** Stored elements of a registered kind, by the reference that selection and hit results use. */
  readonly created: readonly ElementRef[]
  readonly changed: readonly ElementRef[]
  readonly removed: readonly ElementRef[]
  /** Floors, by id. A floor is `changed` when a field of its own or its place among the floors changed. */
  readonly floors: {
    readonly created: readonly string[]
    readonly changed: readonly string[]
    readonly removed: readonly string[]
  }
  /** The other top-level keys whose content changed. For a project: 'meta', 'roomRecords', 'palettes', 'paint', 'site', 'environmentScenes', 'openingLight', 'extensions'. */
  readonly parts: readonly string[]
}
/** The names of the parts of a project. */
export type ProjectPart = Exclude<keyof Project, 'floors' | 'stairs' | 'chimneys'>
/** Whether the change set lists the part. A reader of a project asks through this, so that the name is checked. */
export function partChanged(changes: ChangeSet, part: ProjectPart): boolean
```

The rules of the comparison:

1. It names stored things. A room is derived from walls and room records and has no entry of its own; a reader that caches rooms knows that they depend on the walls of their floor and on `roomRecords`. The same holds for every derived value, also for one that is computed from another stored element: the stored element has the entry.
2. An element that keeps its id is `changed`, also when it moved to another list. It is never reported as removed and created. A reference is listed once, in one of the three lists.
3. A floor that is created or removed brings its elements with it: each is listed as created or removed, unless the other document holds its id on another floor, which makes it `changed`.
4. Content and place decide for elements. An element is unchanged when it holds the same content at every depth, in the same list, at the same place among the elements of that list that both documents hold. Two elements that swap places are both `changed`, and an element is not `changed` because another one was added or removed before it. A handler keeps the object of an element it does not touch, so the comparison costs one identity check for each of those and reads the fields only of an element that a handler built again.
5. A floor is `changed` when a field of its own differs, or when its place among the floors that both documents hold differs. Every key of a floor other than its id and the lists that the kinds name is a field: name, elevation, default ceiling height, period, style, extensions, and any key that is added later. A change inside a list that a kind names is reported for the elements and does not make the floor `changed`.
6. Every top-level key other than `floors` and the lists that the kinds name is a part. A part is listed only when its content differs: two values hold the same content when they are identical, or are lists with the same content at each place, or are records with the same keys and the same content under each key. A key with the value undefined counts as an absent key, in a record and at the top level of the document, while an undefined item in a list still counts as an item (ADR-0319, decision 10). A part that only one of the two documents has is therefore listed, unless its value there is undefined. The fields of a floor are compared the same way.
7. An element list that is absent reads as an empty list.
8. An id that occurs more than once, such as one element id on two floors of a loaded file, stands for all the objects under it. Its entry is unchanged only when objects with the same content are in the same lists in the same order.

Rules 4 to 8 serve one requirement: the change set is empty only when the two documents hold the same content. The dispatcher discards a command whose change set is empty, so anything that a command can change and the comparison cannot name would be lost. A key that nothing names is therefore compared as a field or as a part and is never skipped. A document holds JSON values. A value that is neither a plain record nor a list, which no command writes today, is the same only when it is the same object, so the comparison never reports equal content that it cannot read. The order of the entries within a list of the change set carries no meaning.

The comparison is one function, `changesBetween(before, after, kinds)` in `core/commands/changes-between.ts`. It must find the stored elements of each kind without a list of kinds of its own, so the kind descriptor gains one optional field:

```ts
// core/elements/element-store.ts
/** Where the elements of a kind are stored. A kind with no stored elements, such as rooms, has none. */
export type ElementStore =
  | { readonly floorList: FloorListKey } // walls, openings, dimensions, furniture, underlays, roofs, porches
  | { readonly projectList: 'stairs' | 'chimneys' }
```

A new kind names its list in its descriptor, and the change set covers it with no edit to shared code. `FloorListKey` moves out of `core/elements/project-slices.ts` to be exported.

The dispatcher is generic over its state and knows no kinds, so whoever builds it hands it the reader: `projectChangeReader(kinds)` returns a function from a patch to a change set, and the session passes the one for the built-in kinds. A dispatcher that is given no reader uses `partChanges`, which lists each replaced key whose content differs as a part. That reader is correct for any state, which is why `parts` holds keys as text. On a project it reports a change inside `floors` only as the part `floors`. `core/commands/` never imports the list of kinds.

`reverseChangeSet` swaps created and removed. Undo reports the reverse of the entry's change set, and redo reports the change set itself.

A change set that lists nothing is empty, and a reader returns the empty change set for a patch with no slices. When a command's change set is empty, the dispatcher puts back any slice the handler replaced, so the document keeps its identity, and reports `unchanged`.

The scene view may take a change set as a hint, and its result must not depend on it (descriptor specification, section 7.3). That rule stays.

## 8. The outcome of a dispatch

```ts
// core/commands/dispatch-outcome.ts
export type DispatchOutcome =
  | { readonly status: 'applied'; readonly changes: ChangeSet }
  | { readonly status: 'unchanged' }
  | { readonly status: 'rejected'; readonly rejection: Rejection }
```

- `applied`: the document changed. One history entry was added, or the command was merged into the previous one (section 9.6), the redo stack was cleared, and subscribers were told.
- `unchanged`: the command was valid and its change set is empty, for example a translation by zero, a floor field set to the value it has, or a target that no longer exists. The dispatcher adds no history entry and keeps the redo stack, and the session tells no subscriber. Elements, floor fields, and parts are compared by content at every depth (section 7), so a command that writes the values an element or a room record already has is `unchanged`.
- `rejected`: the command broke a rule (section 10). The document, the history, and the redo stack are as they were, and the session tells no subscriber.

A fault is none of these. A handler that throws anything other than a rule error is reverted, and the dispatcher throws `Error('Command "<type>" failed and was rolled back', { cause })` as it does today.

`undo()` and `redo()` return the same type: `applied` with the change set, or `unchanged` when there is nothing to undo or redo. They no longer return a boolean. The callers that test the boolean are few and are named in the plan.

## 9. Transactions

### 9.1 The interface

```ts
// session/editor-session/editor-session.ts
export interface EditorSession {
  dispatch(command: ProjectCommand): DispatchOutcome
  /** Applies the commands as one undo step, or none of them. */
  transact(description: string, commands: readonly ProjectCommand[]): DispatchOutcome
  /** Opens a transaction. An open one is committed first (section 9.4). */
  beginTransaction(description: string): Transaction
  /** Ends the open transaction as one undo step. With none open, it changes nothing. */
  commitChangeInProgress(): void
  undo(): DispatchOutcome
  redo(): DispatchOutcome
  canUndo(): boolean
  canRedo(): boolean
  /** Leaves nothing to redo, for a caller that took back its own step for good. */
  forgetUndone(): void
  /** The document every view reads: the committed document with the open transaction applied. */
  getProject(): Readonly<Project>
  /** The document without the open transaction: what a save, an export, and a record read. */
  getCommittedProject(): Readonly<Project>
  /** Derived from the document that `getProject` returns. */
  getSceneGraph(): SceneGraph
  subscribe(listener: (change: SessionChange) => void): () => void
}

// session/editor-session/transaction.ts
export interface Transaction {
  /** Adds one command to the transaction. */
  dispatch(command: ProjectCommand): DispatchOutcome
  /** Makes these commands the whole content of the transaction, in place of what it held. */
  replace(commands: readonly ProjectCommand[]): DispatchOutcome
  /** Ends the transaction as one history entry. `unchanged` when it changed nothing in the end. */
  commit(): DispatchOutcome
  /** Ends the transaction and restores the committed document. */
  discard(): void
  isOpen(): boolean
}

// session/editor-session/session-change.ts
export interface SessionChange {
  /** What changed in the document that `getProject` returns. */
  readonly working: ChangeSet
  /** What changed in the document that `getCommittedProject` returns, or null when it did not change. */
  readonly committed: ChangeSet | null
  /** Present when an undo, a redo, or a revert made the change, and absent otherwise. */
  readonly fromHistory?: true
}
```

One transaction can be open at a time (ADR-0177). The `description` becomes the description of the history entry.

`dispatch` on the transaction adds a step, which suits a compound action that is built up over several inputs. `replace` restarts the transaction from the committed document and applies the given commands, with one notification. It suits a drag: on each pointer move the tool says what the whole drag amounts to so far, for example one `elements/translate` by the total distance, and it never has to work out the difference from the previous move. ADR-0177 describes a drag that "dispatches as the pointer moves"; `replace` is that, stated from the start of the drag each time.

`transact` is for a compound action with no change in progress to show, such as a paste or a placement. It tells subscribers once.

`commitChangeInProgress` is for a caller that does not own the open transaction but has to end it. The handle calls it when it closes (section 9.4), so the last write holds the change in progress as one undo step. Subscribers hear of the commit as they would if the owner had committed.

`forgetUndone` is for a key run that comes back to where it began (section 9.6). The run takes back its own step with `undo` and has nothing to record in its place, so it also drops that step from the redo stack. The document stays as it is, so no subscriber is told.

### 9.2 How it works

The dispatcher keeps the mechanics, because it owns the history. The session owns the interface and the notifications.

- Steps apply to the live project object, which stays the document that `getProject` returns. Views need no new way to read.
- On open, the dispatcher takes a shallow copy of the project root. Slices are immutable, so the copy is the committed document for as long as the transaction is open, at the cost of copying about a dozen references. `getCommittedProject` returns the copy while a transaction is open and the live object otherwise.
- Discard assigns every slice back from the copy.
- Commit compares the copy with the live root key by key. The differences are the patch of the one history entry, and `changesBetween` over the same pair gives its change set. A transaction whose change set is empty ended where it began: commit assigns every slice back from the copy, adds no entry, and reports `unchanged`.
- A step is recorded with its own patch only so that a failed or refused step can be reverted.

What each event tells subscribers:

| Event                                                  | `working`                         | `committed`               |
| ------------------------------------------------------ | --------------------------------- | ------------------------- |
| A command outside a transaction                        | its change set                    | the same change set       |
| An undo, a redo, or a revert, with `fromHistory: true` | its change set                    | the same change set       |
| `transact`                                             | the change set of the whole group | the same change set       |
| A step or a `replace` in an open transaction           | what that call changed            | null                      |
| Commit                                                 | empty                             | the transaction's changes |
| Discard                                                | the changes back to the committed | null                      |
| `unchanged` or `rejected`, anywhere                    | no notification                   | no notification           |

A revert takes the newest step back as a step of its own, which an undo can take back in turn. `fromHistory` lets a subscriber ignore these three. The message that porch steps now run into the house uses it to say nothing on an undo or a redo (ADR-0333, decision 9). An undo that first commits an open transaction sends two notifications, and only the second has the field.

### 9.3 Which document each reader gets

| Reader                                                                         | Document  | How                                                                  |
| ------------------------------------------------------------------------------ | --------- | -------------------------------------------------------------------- |
| Plan view, 3D view, inspector, live readouts, bridge hooks, selection follower | working   | `getProject`, `getSceneGraph`, every notification                    |
| Rule functions the editor calls to clamp a drag                                | working   | `getProject`                                                         |
| Autosave write                                                                 | committed | `getCommittedProject`; acts only when `committed` is not null        |
| Unsaved-changes mark (`session/handle/session-mark.ts`)                        | committed | counts only notifications whose `committed` is not null              |
| Project record (`session/handle/handle-record.ts`)                             | committed | `getCommittedProject`                                                |
| Explicit save, flush, and close of the handle                                  | committed | section 9.4 says what close does first                               |
| Exports: archive, plan file, drawing, image (`session/flows/`, `app/`)         | committed | `getCommittedProject`; a scene graph through `deriveSceneGraph`      |
| The list of assets a project uses (`session/flows/asset-users.ts`)             | working   | an asset that only an open transaction uses must still count as used |
| Project name in the application frame and the Projects page                    | working   | they are views                                                       |

A test in `tests/architecture/` holds the split: in `session/` and `app/`, a file that writes or exports reads `getCommittedProject`, and the list of files allowed to call `getProject` there is short and explicit.

### 9.4 Another write while a transaction is open

**Decision (owner item 3).** Anything else that writes to the session first commits the open transaction, then does what it was asked.

- `session.dispatch`, `session.transact`, and `beginTransaction` commit the open transaction and then proceed. The earlier owner finds `isOpen()` false; a later `dispatch` or `replace` on its handle is rejected with the rule `session/transaction-ended`, `commit` reports `unchanged`, and `discard` does nothing.
- `undo` commits the open transaction and then undoes it. The user sees the change in progress go away, as with Escape, and redo brings it back. `redo` with a transaction open commits it, which clears the redo stack as any new edit does, and reports `unchanged`.
- While the open transaction holds a step that changed the document, `canUndo()` is true and `canRedo()` is false: a redo would first commit the transaction, which clears the redo stack. A step that changed nothing does not count. With no such step held, both report what the history holds.
- Closing the handle commits an open transaction before its last write, so a project closed in the middle of a drag keeps the element where the drag had put it, as one undo step. Autosave on its timer never ends a transaction and never writes one.

The reason is that nothing can get stuck. A transaction whose owner forgot to end it would otherwise block every edit and every save. The cost is that a stray command can cut a drag short at its current position, in a valid state, as one undo step. Section 19 names the alternatives the owner did not take: refusing the other write, or discarding the open transaction.

A tool that wants the undo key to mean something else while its transaction is open handles the key itself in its key scope before the session sees it (section 13).

### 9.5 A rejected step

**Decision (owner item 4).** A step that breaks a rule is refused, and the transaction stays open with what it held.

- `transaction.dispatch` returns `rejected` and the earlier steps stand.
- `transaction.replace` is all or nothing: if any of its commands is rejected, the transaction keeps the content it had before the call.
- `transact` is all or nothing too: a rejection restores the document and returns the rejection.

A drag therefore rests at its last valid position when a step is refused, even where the editor has no clamp. The editor still calls the rule functions before each step so that it can clamp to the nearest valid value and say why (ADR-0122, ADR-0179).

### 9.6 `coalesceWith` goes

**Decision (owner item 2).** `coalesceWith` is removed once transactions exist (#1459). ADR-0177 expected this.

A field that applies its value while the user scrubs or types opens a transaction on the first change, calls `replace` with the one command for the present value, commits on blur, Enter, or pointer release, and discards on Escape. A drag does the same from pointer down to release. The ten commands that coalesce today lose the member, `core/commands/handlers/coalesce-matching-params.ts` is deleted, and `Command` holds no function anywhere.

This fixes the two faults of section 2.4: a scrub has an end, so two scrubs are two undo steps, and it can be canceled.

When #1459 was built, each inspector field whose command merged applied its value only when the edit was committed, so no field transaction was built. `coalesceWith` is removed, and each committed field edit is one undo step. The opacity slider of an underlay is the one control that applies its value while it moves. Its command never merged, so each value it passes through is an undo step until the slider opens a transaction. A run of R turns on a chimney stack stays one undo step through the key-run helper that handle keys use. The measure fields of a roof, a porch, and a chimney follow the transaction pattern above since #1723: each field holds its own transaction and applies its value when the typing pauses (ADR-0294). The ceiling height and the story height of a floor do the same since #1754 (ADR-0295).

## 10. Rules and rejections

### 10.1 The rejection

```ts
// core/model/rejection.ts
export type RuleName = keyof RuleDetails

export type Rejection<Name extends RuleName = RuleName> = {
  [N in Name]: {
    /** The rule that was broken, such as 'opening/no-overlap'. */
    readonly rule: N
    /** A full sentence that a field can show as it is. */
    readonly message: string
    /** What a caller needs to explain or repair the refusal. Its form depends on the rule. */
    readonly detail: RuleDetails[N]
  }
}[Name]
```

`RuleDetails` is a map from rule name to detail type. The rules with nothing to add to their message are listed in `RuleNameWithoutDetail` and map to `null`; the two length rules map to `{ label, valueMm }`, and `opening/no-overlap` maps to `{ openingIds, bayIds }`, the ids of what stands in the way. `RuleDetails` itself is not exported. Rule names have the form `area/rule`, as command types do. Like `CommandOf`, `Rejection` is a union with one member for each rule, so a caller that tests `rejection.rule` gets the detail type of that rule.

These types sit in `core/model/` beside `require-rule.ts`, because the rule functions live in `core/model/`, `core/roof/`, `core/porch/`, and `core/geometry/`, and none of those may import `core/commands/`.

`RuleError` carries the rejection, and `requireRule(holds, rule, message)` builds one with no detail, so it takes only a name from `RuleNameWithoutDetail`. `checkNumber(value, within, { rule, message })` does the same for a number. A rule with detail throws `new RuleError({ rule, message, detail })`. `InvalidLengthError` stays where it is, because the pack command line tool loads `core/units/length-bounds.ts` under plain node. One function, `rejectionOf(error)` in `core/commands/rejection-of.ts`, maps it to the rules `length/positive` and `length/non-negative` with the detail `{ label, valueMm }`.

The dispatcher catches a thrown error, reverts the step, and asks `rejectionOf`. A rule error becomes the `rejected` outcome. Anything else is a fault and is rethrown (section 8).

Every existing rule gets a name in #1460, about 50 call sites of `requireRule` and `checkNumber`. The messages do not change. The editor reads `outcome.rejection.message` where it read `err.cause.message`, and no editor file reads `err.cause` afterwards.

Two refusals come from the session, not from a handler, and use the same form: `session/closed` for an edit after the handle closed, which keeps raising the `edit-refused-after-close` notice, and `session/transaction-ended` (section 9.4). The wrapper in `session/handle/refuse-edits-after-close.ts` covers `transact` and `beginTransaction` as well as the three methods it covers now.

### 10.2 One function for each rule

Each rule is one pure function in `core/` that takes the document and the proposed value and says whether the value is allowed, with what the editor needs to clamp to the nearest allowed value where that makes sense. The handler calls it and rejects. The editor calls it before a step, to clamp or to explain (ADR-0179). `core/model/opening-overlap.ts` is the model: `openingOverlapRejection` decides and says what stands in the way, `openingWouldOverlap` answers the same question with yes or no, and `clampOpeningMove` and its siblings clamp.

### 10.3 The inventory

**Decision (owner item 5).** A refusal is a project rule when the project would be wrong with it broken, however the state got there: through a tool, a paste, an import, or a script. The handlers enforce project rules, so no caller can skip one. The owner ruled that every refusal the editor makes today must hold at that level. A refusal stays the habit of one tool only when it is about the input and not about the project, and only with a strong reason.

Rules that only the editor enforced before this work and that move into handlers. #1461 and #1462 built them, and the table names the functions as built:

| Rule name                  | What it requires                                                                                     | Function in `core/`                                                                                 | Handlers                                                                   | Sub-issue    |
| -------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------ |
| `opening/no-overlap`       | An opening shares no stretch of its wall with another opening or a drawn bay                         | `requireClearWall`, `requireClearOfStored` (`core/topology/require-clear-wall.ts`)                  | place, move, resize, resize edge, paste; a mirror command when one exists  | #1461        |
| `opening/within-wall`      | An opening's span lies within its host wall                                                          | `requireWithinWall` (`core/topology/require-within-wall.ts`)                                        | place, move, resize, resize edge                                           | #1462        |
| `opening/minimum-width`    | An opening is at least `MIN_OPENING_WIDTH_MM` wide                                                   | `requireOpeningWidth` (`core/topology/require-opening-width.ts`)                                    | place, resize, resize edge                                                 | #1462        |
| `opening/host-wall`        | The host wall of a new opening exists on its floor                                                   | `requireHostWall` (`core/topology/require-host-wall.ts`)                                            | place                                                                      | #1461        |
| `wall/minimum-length`      | A wall is longer than the junction tolerance                                                         | `requireWallLength` (`core/model/wall-rules.ts`)                                                    | add wall, move endpoint                                                    | #1462        |
| `dimension/minimum-length` | A dimension joins two different points                                                               | `requireDimensionLength` (`core/model/dimension-rules.ts`)                                          | add dimension                                                              | #1462        |
| `stair/floor-above`        | A stair starts on a floor that has a floor above it                                                  | `requireFloorAbove` (`core/model/floor-above.ts`)                                                   | add stair                                                                  | #1462        |
| `name/not-empty`           | The name of a project, a floor, or an environment scene is not blank                                 | `requireName` (`core/model/name-rules.ts`)                                                          | rename project, rename floor, add and rename environment scene             | #1462        |
| `underlay/calibration`     | The scale of an underlay is positive and finite                                                      | `requireUnderlayScale` (`core/model/underlay-rules.ts`)                                             | calibrate underlay                                                         | #1462        |
| `underlay/opacity`         | Opacity is between 0 and 1                                                                           | `checkUnderlayOpacity` (`core/model/underlay-rules.ts`)                                             | set underlay opacity                                                       | #1462        |
| `site/location`            | Latitude and longitude are in range; the north bearing is finite                                     | `requireSiteLocation`, `requireNorthBearing` (`core/model/site-rules.ts`)                           | set site location, set north bearing                                       | #1462        |
| `floor/height`             | A floor's ceiling height and its story height are above 0 and at most 100 m; its elevation is finite | `requireCeilingHeight`, `requireStoryHeight`, `requireFloorElevation` (`core/model/floor-rules.ts`) | add floor, set floor ceiling height, set floor elevation, set story height | #1462, #1754 |
| `floor/story-fit`          | The ceiling of a floor leaves at least 50 mm under the next higher floor                             | `requireStoryFit`, `requireStoriesStillFit` (`core/model/floor-rules.ts`)                           | add floor, set floor ceiling height, set floor elevation, set story height | #1754        |
| `floor/no-floor-above`     | A floor whose story height is set has a floor above it                                               | `requireStoryHeightOf` (`core/model/floor-rules.ts`)                                                | set story height                                                           | #1754        |
| `roof/distinct-footprint`  | Two roofs on one floor do not have the same footprint                                                | `requireDistinctRoofFootprint` (`core/roof/roof-footprint.ts`)                                      | add roofs, set roof outline, translate                                     | #1462        |
| `chimney/no-overlap`       | Two chimney stacks that stand on a shared floor may touch and do not overlap                         | `requireStackApart` (`core/chimney/chimney-overlap.ts`)                                             | add chimney, set chimney, translate                                        | #1462        |

What was built on 23 and 24 December 2026 adds these points to the table:

- A stored break does not get in the way of an edit that leaves it no worse. An opening that a shortened wall left past its end can become narrower where it is, and a move must put it on the wall. An opening below the narrowest width may keep its width or grow. Two stacks in overlap can be edited, moved together, or moved apart, and only a change that makes the overlap larger is refused.
- `floor/story-fit`, `floor/no-floor-above`, and the story height under `floor/height` came on 24 December 2026 with the heights of a floor (#1754), and no tool enforced them before. ADR-0295 explains them.
- A stair whose start floor the project does not hold is refused by `stair/floor-above`.
- The latitude and the longitude are set by one command. `site/location` judges only the one that changes, so one stored out of range does not stop a change to the other.
- A typed width that does not fit around the center of an opening slides the opening along its wall (note in ADR-0122). One below the narrowest width is refused at the field, and the stored width stays. The sentence of `opening/minimum-width` gives the width in the unit of the project, and on a wall shorter than any opening it says that the wall is too short.
- Pasted openings are held to `opening/no-overlap` and not to `opening/within-wall`. Under `opening/no-overlap`, a pasted opening is held clear of the openings and drawn bays that the floor had before the paste, and clear of the other pasted openings where they are stored. A pasted bay blocks no pasted opening (ADR-0320, rule 7). Placing an underlay does not check its scale or opacity, and adding a floor does not check its name.
- A refusal shows the sentence of the rule on the plan and speaks it. This holds for a paste, a placed opening, a drag of an opening, a wall end, or the selection, a resize of an opening by its jamb, a move by arrow key, a turn with R, a base floor choice of a chimney, and a porch handle that a rule of the porch stops, by drag or by arrow key.

The last two rows come from four refusals that only a tool or a field made before. The owner ruled that the project must enforce each of them, and gave the test: a roof over another roof is fine, and a roof in the same place as another roof is not. This is what becomes of the four.

- **A roof drawn where a roof already covers the rectangle.** A project may hold a roof under another roof, on its own floor or on another, and the test building has one on purpose. It may not hold two roofs in the same place. The rule is `roof/distinct-footprint`: two roofs on one floor do not have the same footprint. The footprint is the outline, and two outlines are the same when they have the same corners within the length tolerance of `core/geometry/tolerance.ts`, wherever each loop starts. Pitch, overhang, edge kinds, and plate height play no part. The Roof tool asks the rule function and refuses what the handler would refuse, so a rectangle that lies under a roof with a different footprint is placed. That narrows decision 5 of ADR-0274, which refused every rectangle that the existing roofs hide. The owner accepted this narrowing.
- **"This story already has a roof" in the cover option.** The refusal guards against a second cover that stacks equal roofs, and `roof/distinct-footprint` forbids that by every path. `floor/add-roofs` is all or nothing, so a cover with a roof that repeats a footprint is rejected whole. The cover option asks the same function first and keeps its sentence. A story whose roofs all have other footprints, such as one with a roof drawn by hand over a bay, can be covered. That narrows decision 2 of ADR-0274, which refused a story with any roof. The owner accepted this narrowing as well. A hand-drawn roof that differs from a cover body by a wall thickness does not have the same footprint, so the two can stand almost on top of each other, and one undo removes the cover.
- **The pitch range checked as the user types.** The range has been a project rule all along. The roof handlers enforce it, and #1460 names it `roof/pitch-range`. The editor holds a second copy of the comparison. `core/roof/roof-rules.ts` gains one function that decides the range, and the handler rule and the pitch field both call it. The field keeps the two jobs of a field: it reads the text and converts the unit.
- **A press inside a standing chimney stack.** ADR-0275 refuses the press because two presses would otherwise put one stack on another. The owner ruled that the project forbids the state itself. The rule is `chimney/no-overlap`: two stacks that stand on a shared floor may touch and may not overlap. The floors a stack stands on are the ones `chimneySegments` gives it, that is its base floor and each floor above it that the stack passes before its top. Two footprints, as `chimneyFootprintCorners` gives them, overlap when the part they share has an area; edges that meet within the length tolerance only touch. Stacks that share no floor may overlap in plan. The rule is enforced on add chimney, set chimney, and translate. The Chimney tool asks the rule function about the stack a press would place and refuses what the rule refuses, with the sentence it has today, so the press test of `chimneyPlacement` goes and no tool habit is left. This narrows ADR-0275 in two ways. Two stacks on a shared floor may no longer partly overlap, and a move or an inspector edit may no longer put one on another. The press also refuses a little more than before: a press beside a stack is refused when the new stack would cut into it, where today only a press inside a stack is.

Overlap almost never makes sense in a building, which is why the owner chose this rule. A compound stack is drawn as rectangles that touch, and overlapping solids would also fight for the same pixels in the 3D view. Two limits of today's model bound the floor scope:

- A stack ends only above the roof over it, so it crosses every floor between its base and that roof. Two stacks one above the other therefore share the upper floor in nearly every building, and a stack that narrows above a floor cannot yet be drawn as two stacked records. That needs a stack that can end at a floor, a model change with its own issue. The floor scope already holds for the rare pair whose ranges are apart.
- The floors a stack crosses follow the roofs and the floor elevations. A roof or floor edit does not check this rule, so it can leave two stacks overlapping on a floor they now share. Such a project is listed when it opens (section 10.4).

Each of these refusals now has a project rule beneath it. One refusal of the editor still has none: that a porch stands clear of the house. The Porch tool asks it when a porch is placed, and a porch handle asks it by drag and by arrow key (ADR-0289). A command accepts a porch that overlaps the house, and the report of section 10.4 does not list it.

Conditions that stay faults and keep throwing a plain error, because only a programming mistake can cause them: an element kind that is not registered, a duplicate id in a new element, a room record that does not exist, and a furniture fit that is not known.

Gaps found on the way that are not in this inventory, because nothing in the editor enforces them either and no sub-issue covers them: removing a floor checks only for chimneys, not for stairs or for the last floor; a paste does not check for id collisions. They need their own issue.

### 10.4 A document that already breaks a rule

**Decision (owner item 6).** Opening a plan that breaks a rule succeeds. It lists what breaks which rule and changes nothing.

`ruleBreaksOf(project)` in `core/model/` calls the functions that the handlers refuse by and returns a list of `{ rule, message, elements }`, with element references. Two rules, `opening/head-below-wall-top` (ADR-0320) and `paint/readable-color` (ADR-0330), are reported and never refused. `createDocumentHandle` calls it once for each new handle, after the migrations. It keeps the list as `DocumentHandle.ruleBreaks` and raises one handle notice, `breaks-rules`, when the list is not empty. The list describes the project when it opens, and an edit does not change it. A restored copy gets a new handle, with its own list and notice.

What one break stands for:

- Two openings, two bays, or two chimney stacks that overlap give one break for each pair, with both elements. So do an opening and a bay on the same stretch of wall, and two roofs with the same footprint.
- One rule function gives one break, for the first thing it refuses. A roof with a bad pitch and a bad overhang is listed once.
- `elements` is empty when the break is on a floor, a name, the site, or the color of a finish.
- A room is named by the id of its record. A bow with no facet count is judged by the count it is drawn with.

A check that throws without naming a rule, as for a chimney on a floor that is gone, gives no break and does not stop the open.

The app shows a warning with the number of breaks: "This project opened unchanged. It has 1 problem that needs your attention." or "This project opened unchanged. It has 2 problems that need your attention." It does not say which elements are at fault. Issue #1766 adds a list that leads to each one.

Nothing is repaired on open, and loading never refuses a document for a broken rule (ADR-0179). The rule functions run only on the value a command proposes, so a stored break does not block edits elsewhere. An edit to one of the offending elements must leave that element valid or, for the rules listed under the table of section 10.3, make the break no worse. Two stored openings that overlap can each be moved clear, and a move that would still overlap is refused, as #1461 says. The rule for openings judges a new opening and a new position or width. An opening in a stored overlap can still change its height, its sill, its swing, or its type, because none of these changes the stretch of wall it takes up.

Out of scope for this work: the owner wants a later feature that proposes fixes for each break and asks the user which one to apply. It covers the breaks with no single right fix as well, such as two openings that overlap, where either one could move, narrow, or go. This design builds the report only. The list that `ruleBreaksOf` returns is where that feature starts, and a fix the user picks would be a group of commands applied with `session.transact`, so it is one undo step and passes the same rules as any edit. Follow-up issue to be filed.

## 11. Scene graph caches

A cached node depends on its element and on exactly the floor fields that its derivation takes as input. The cache compares those fields by value. A room node has two inputs from outside its own floor: the depth of the floor structure, which follows the floor's elevation and the floor below, and the rooms of that floor, which say which of the node's sides stand over a ceiling (ADR-0295). `createSceneGraphDeriver(kinds)` returns the derive function, and the deriver takes no change set.

```ts
// core/scene/floor-fields.ts
export type FloorFields<Field extends keyof Floor> = Readonly<Pick<Floor, Field>>

export function cachedByFloorFields<const Field extends keyof Floor, Source extends object, Node>(
  fields: readonly Field[],
  derive: (floor: FloorFields<NoInfer<Field>>, source: Source) => Node,
): (floor: Floor, source: Source) => Node
```

Each node derivation narrows its `floor` parameter to the fields it reads. A wall node and a room node read the floor's id and `defaultCeilingHeight`. An opening, furniture, underlay, or dimension node reads only the id, and a stair node reads no floor field. `cachedByFloorFields` keeps a copy of the listed fields with the node and derives the node from that copy. It reuses the node while the source is the same object and each copied field has the same value. `NoInfer` makes the list decide the fields, so a derivation that reads a field the list leaves out does not compile. Because the derivation sees only the copy, it cannot read such a field at run time either. The room and opening entries have more inputs, so they use the copy and compare pair from the same module beside their other comparisons: the plan geometry's rooms and the depth of the floor structure for the room entry (a second step then compares the sides over a ceiling by value), and for the opening entry its host wall, the owning wall's thickness, and the room side. The cut room entry compares each shape's footprint and, for each room, whether the shape rises through its ceiling. These are the only things the cut reads.

The rule a test can check: a node is never stale, so a warm derivation equals a cold one after any edit, with no notice from anyone. A node whose inputs did not change keeps its identity, so renaming a floor keeps every wall, room, opening, furniture, underlay, and dimension node. Changing a floor's elevation keeps all of them but the rooms of each floor whose structure depth changes with it, such as that floor or the floor above. A new ceiling height does the same to the rooms of the floor above, besides the walls and rooms of its own floor. An edit on the floor below can also reach a room above, when it changes which of that room's sides stand over a ceiling. Roofs, porches, and chimneys compare by value what they read from their floor and from the floor above, as they did before this work. A chimney stack whose nodes say the same keeps its node objects.

The change set still reaches every subscriber, and the scene view may use it as a hint (section 7). The deriver does not need it, and a second stateful deriver cannot go stale.

## 12. What a drag may cost

ADR-0186 gates counts and reports times. The same split applies here.

Gated, as counts on the reference project of `tests/performance/` (4 floors, 108 walls, 40 rooms, 44 openings, 200 furniture pieces):

- A step in an open transaction rebuilds exactly the 3D groups that the same command rebuilds as a committed edit in `baseline-scene-rebuild.json`. For a wall endpoint that is 1 wall group, 2 rooms rebuilt and 1 removed, 2 openings, and the 4 floor groups. A `replace` with the same command for a new value counts the same.
- A commit rebuilds nothing and draws nothing: its `working` change set is empty.
- A discard rebuilds what the reverse of the last state rebuilds, and no more.
- A step redraws the plan with the draw calls of the same command made as a committed edit. `baseline-plan-draw.json` counts the reference project before any edit, so an edit that changes what is drawn changes the count.

A new count test runs the six reference edits as transaction steps. It compares their 3D groups with the existing baseline and their plan draw calls with the same edit made at once, so the transaction can add no rebuild and no draw of its own.

Reported, as times from `pnpm perf:report`, never gated:

- The command layer's own share of a step (the handler, the patch, the change set, and the bookkeeping of the transaction) gets its own row in the report. The target on the reference project is a median under 1 ms.
- The rest is what the baseline already measures. On the development machine at commit `a189fa9f`, the scene update after a wall endpoint move takes a median of 4.3 ms, a furniture move 2.9 ms, and an opening resize 3.6 ms, all inside the 8 ms scene update budget of design specification section 6.10. A plan redraw takes 0.5 ms.
- The 3D view is the limit. From edit to finished render on the main thread, with the whole building in view, a wall endpoint move takes a median of 24.5 ms, an opening resize 27.0 ms, and a furniture move 14.5 ms. A display frame is 8.3 ms.

**Decision (owner item 7).** The plan never waits for the 3D view. The 3D view updates at most once for each animation frame and always from the newest working document, so on a large project it skips steps. It never shows a state the plan did not show, and it shows the final state. Making the 3D update itself cheaper is the scene view's work (#689), which can use the change set as a hint.

The session does not throttle. One step for each animation frame is the gesture primitive's job (#589).

## 13. How tools use it

The tool contract belongs to #691, and its specification (`docs/specs/2026-12-18-tool-contract-and-keyboard-router.md`, ADR-0283) names the effects. A tool's state machine returns effects with its next state, and the tool host applies them. Apart from the guarded `undo()` of a wall run (item 3 below), six effects write to the document:

- `dispatch`, one command as one step: the host calls `session.dispatch`;
- `transact`, several commands as one step: the host calls `session.transact`;
- `begin`, the start of a change in progress: the host calls `beginTransaction` and keeps the handle;
- `replace`, the content of that change: the host calls `replace` on the handle, with the commands for the whole change since the gesture began;
- `commit` and `discard`, which end it.

No effect adds a single step to an open transaction, so a tool never calls the handle's `dispatch`. A drag that sent a step for each pointer move would run the handlers through every position on the way and leave a command for each move in the history entry. A `replace` with the whole change gives the document that one command on release gives today (section 2.4).

What the host can rely on:

1. Escape is `discard`. No history entry is left, and every view returns to the committed document in the same notification.
2. A pointer move and an arrow-key nudge during one drag are both a `replace` with the total so far, so they are one undo step (#1527).
3. A wall run opens no transaction (owner item 8). Each wall is committed as its own undo entry when its end corner is placed, as ADR-0060 decided, and the wall tool returns it as one `dispatch`. The committed document holds the wall at once, so autosave sees it and a crash during a run loses no placed wall. After a run, each undo removes one wall, so a room of six walls takes six. Backspace during a run stays what it is today: an `undo()` that the run makes only while the newest history entry is still its own. Escape ends the run and keeps its walls.
4. A placement is one step: one `dispatch` when it is one command, and one `transact` when it needs several (#1524).
5. A transaction can be ended by another write (section 9.4). A tool's state machine cannot ask the session, so the host checks `isOpen()` before it passes the machine its next input. When the transaction is gone, the host cancels the machine, which returns to its idle state, and ignores the rest of that gesture.
6. The host ends its transaction when its tool is put away or the active floor changes. A drag that has not finished is discarded.

No transaction in this design stays open for longer than one drag or one field edit, so a run of walls never holds autosave back.

## 14. Two windows and more than one person

The owner's condition is that the form of inverse data and change sets must not rule out one project in two windows, or editing by more than one person. Neither is built here. This is why the design leaves both open:

- A command is plain data with typed parameters and no function, so it can cross a window or a network by structured clone.
- Creators make ids and handlers make none (section 4, rule 3), so a command replayed on a copy of the same document gives the same document. That is what a second window showing the same project needs.
- A change set names elements by reference and holds no object from one window's memory, so it can be sent as it is.
- The slice patch is local to one session's history and is not what would be shared. Editing by more than one person needs an undo that touches only the elements its own entry changed. A patch holds each replaced slice before and after, and the element-level difference is a pure function of that pair: `changesBetween` already walks it. A later design can derive element patches from the history as it stands and needs no change to any handler.
- A transaction's steps reach subscribers one by one with their change sets, so a second window can follow a drag in the first.

What this design does not decide: an identity for each window or person, an order for commands from two sources, and merging. Those need a server and their own decision record, as the session layer specification says.

## 15. Migration

Each sub-issue is one pull request, built as test-first steps. No step leaves `main` failing. The plan gives each step its test file and the files it may touch.

| Order | Sub-issue | What lands                                                                                                            | What keeps `main` whole while it lands                                                                                                  |
| ----- | --------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | #1451     | `CommandOf`, `ProjectCommandMap` with the wall, opening, opening light, room, project, dimension, and transform files | The registry keeps `registerUntyped` for the files not yet moved, and `dispatch` takes `ProjectCommand` or the old `Command`.           |
| 2     | #1452     | The other thirteen files and the two generic commands; `registerUntyped` and the old `Command` go                     | Files move one at a time. The cast in `underlay-menu-panel.tsx` goes with the underlay file.                                            |
| 3     | #1453     | `DocumentPatch`, `HistoryEntry`, undo and redo from data                                                              | `coalesceWith` keeps working by merging patches. No handler changes.                                                                    |
| 4     | #1454     | `ElementStore` on the kinds, `changesBetween`, the `applied` and `unchanged` outcomes, `SessionChange`                | Listeners that take no argument keep working. The few callers that test the boolean of `undo` and `redo` move in the same pull request. |
| 5a    | #1455     | Cached nodes keyed on the floor fields they read (`cachedByFloorFields`)                                              | The deriver keeps its signature, so no caller changes.                                                                                  |
| 5b    | #1460     | The `rejected` outcome, rule names, the editor reading outcomes                                                       | Messages are unchanged. `rejectionMessage` reads the outcome and replaces `lengthRejectionMessage`.                                     |
| 5c    | #1456     | Transactions, `getCommittedProject`, the readers of section 9.3                                                       | No drag uses a transaction yet, so behavior is unchanged for the user.                                                                  |
| 6     | #1457     | The selection move and the wall drags on transactions                                                                 | One drag at a time. A drag not yet moved keeps dispatching on release.                                                                  |
| 7     | #1458     | The opening, furniture, stair, and underlay drags on transactions                                                     | The same.                                                                                                                               |
| 8     | #1459     | `coalesceWith` is deleted; committed field edits are one undo step each                                               | Each of the twelve creators loses the member only after the tests that pinned its merge are retrofitted.                                |
| 9     | #1461     | `opening/no-overlap` in the handlers                                                                                  | The editor keeps clamping as before. A paste of openings that overlap each other is refused.                                            |
| 10    | #1462     | The other rules of section 10.3                                                                                       | One rule at a time, each with its editor caller moved to the shared function in the same step.                                          |
| 11    | #1648     | `ruleBreaksOf` and the `breaks-rules` notice                                                                          | Reporting only. Nothing is repaired or refused.                                                                                         |

Steps 5a, 5b, and 5c need only step 4. #1455 can run beside the other two. #1460 and #1456 both touch the dispatcher and the session, so they run one after the other, and the plan puts #1460 first so that the transaction work can use rejections from its first test. If #1456 is built first instead, a step on an ended transaction reports `unchanged` until #1460 lands, and #1460 adds the tests for a rejected step in a transaction (section 9.5).

#1457 and #1458 are in this table because they are open sub-issues of #686 and the epic's done conditions need them, though the first list of sub-issues for this specification left them out.

## 16. What done means

Each line is a test or a lint rule, and each belongs to the sub-issue named.

- A moved command with a wrong or missing parameter does not compile (#1451), and that holds for one command of every handler file (#1452).
- The keys of the command samples equal `registry.types()` (#1452).
- For every registered command: its history entry survives a structured clone; undo then redo gives the same document; applied to two copies of one document it gives equal documents (#1453).
- A handler that throws leaves the document, the history, and the redo stack as they were (#1453).
- A command whose change set is empty adds no history entry, keeps the redo stack, and tells no subscriber. Every sample command is `applied` on its first dispatch, and none is reported as `unchanged` when its handler changed content (#1454).
- Every sample command sent a second time is `applied` only when it changed the document, and keeps the redo stack otherwise (#1709).
- For one command of each handler file, the change set lists the expected references, and undo reports its reverse (#1454).
- A floor's ceiling height changes and the cached scene graph gives a fresh wall height; a change to one wall leaves an unrelated wall node identical by reference (#1455).
- Three commands in a transaction are undone by one undo. A discarded transaction leaves the document, the history, and the unsaved-changes state as they were. Autosave fired during an open transaction stores none of its steps. These tests import no React (#1456).
- A write from elsewhere commits the open transaction first (#1456).
- The count tests of section 12 hold (#1456).
- During a drag the 3D view and the inspector show the value the plan shows; Escape leaves no history entry and release leaves one (#1457, #1458).
- A committed edit of one field is one undo step and two in a row are two, for each command that coalesced, and `coalesceWith` appears nowhere in the sources (#1459).
- For each existing rule, a dispatch that breaks it returns the rule's name; no editor file reads `err.cause` (#1460).
- No path produces two overlapping openings on one wall: pointer placement, pointer move, pointer resize, keyboard move, paste, and a direct dispatch (#1461).
- For each rule of section 10.3, a direct dispatch that breaks it is rejected with its name, and no rule there is enforced only in `editor/`. The test has no allow list, since no tool habit remains (#1462).
- The Roof tool places a rectangle under a roof with a different footprint, the cover option covers a story whose roofs have other footprints, and neither can put two roofs with one footprint on a floor (#1462).
- No path puts two stacks that share a floor in overlap: a press, a keyboard placement, a move, an inspector edit, and a direct dispatch. Two stacks that touch are accepted (#1462).
- A document that breaks a rule opens, and a test reads the report (#1648).

## 17. Changes to other documents

- Design specification section 7.1: its last paragraph now points here, and says which of its bullets this design replaces and when. ADR-0282 explains the change. The interfaces shown there stay as the record of the original design.
- ADR-0176, ADR-0177, and ADR-0179 are not changed. ADR-0282 answers the questions they left to this specification.
- ADR-0060 is not changed. A wall still commits when it is placed, and a run opens no transaction.
- ADR-0274 and ADR-0275 each have a dated note of 23 December 2026. Decisions 2 and 5 of ADR-0274 are narrowed to `roof/distinct-footprint`. ADR-0275's press refusal is replaced by `chimney/no-overlap`, and its statement that two stacks may touch or partly overlap is narrowed to stacks that share no floor (section 10.3). Neither record is superseded as a whole, so neither changes its status.
- Design specification section 9.3 lists command coalescing among the property-based tests. #1459 rewords that phrase when it deletes `coalesceWith`.
- `ARCHITECTURE.md` gets a line on transactions and the two documents of a session when #1456 lands, not before.

## 18. Risks

- A reader can be left on the wrong document. An export that reads the working document could write a half-finished drag. The architecture test of section 9.3 exists for this, and #1456 moves every reader in the table in one pull request.
- `undo()` and `redo()` change their return type, and a caller that still tests the old boolean would always see a truthy object. The plan names each caller, and #1454 moves them together.
- A handler could mutate in place. The patch and the change set both rest on handlers replacing slices. This risk is not new (ADR-0005), and the test that runs every command through undo and redo catches a handler that breaks the convention for its sample.
- An implicit commit can surprise a tool. A tool that does not check `isOpen()` would keep sending steps to a closed transaction. They are rejected and change nothing, so the failure is a drag that stops, and the document is not damaged.
- A stored document may break a new rule. A plan with a 20 mm opening, an overlap, or two roofs on one footprint stays as it is and is reported (section 10.4). The rule functions run only on proposed values, so such a plan stays editable.
- The 3D view cannot follow a drag at display rate on a large project. Section 12 states the figures. This design keeps the plan responsive and leaves the 3D cost to #689.
- An open transaction delays autosave. A wall run opens none (section 13), so the longest one is a field that the user leaves in the middle of an edit, and what a crash can lose there is that one edit.
- A roof drawn under a roof with a different footprint is placed, which the Roof tool refused before, and it may show no line of its own in the plan. The new roof is selected and announced, and one undo removes it.
- A move or an inspector edit that makes two stacks overlap on a shared floor is refused, which ADR-0275 allowed before its note. A plan that relied on overlapping stacks is listed when it opens and has to be redrawn with stacks that touch.

## 19. Owner rulings

The owner ruled on all eight on 18 December 2026. Each item gives the ruling, the sections written to it, and what was not taken.

1. How undo steps are stored and how changes are worked out (sections 6 and 7). Ruling: record the top-level parts that each command replaced, and work out the change set by comparing them. Not taken: element-level patches as the stored form; each handler declaring its own changes.
2. Whether `coalesceWith` stays (section 9.6). Ruling: remove it. Fields and drags open transactions. Not taken: keep both; keep it for typed text only.
3. Another write, an undo, or a close while a change is in progress (section 9.4). Ruling: finish the change in progress as its own undo step, then act. Not taken: refuse the other write; discard the change in progress first.
4. A step that breaks a rule during a drag (section 9.5). Ruling: refuse the step and keep the drag at its last valid state. Not taken: cancel the whole drag; check rules only on release.
5. Which editor refusals the project enforces (section 10.3). Ruling: the twelve become project rules, and four more that only a tool or a field makes today must hold in the project as well. Two of them become `roof/distinct-footprint`, and the owner accepted that this narrows decisions 2 and 5 of ADR-0274. One is the pitch range that the handlers already enforce. The fourth becomes `chimney/no-overlap`: stacks that share a floor may touch and may not overlap, the press refusal follows from it, and ADR-0275 is narrowed to match. No tool habit remains. Not taken: leaving the four to the tools; turning the roof refusals into rules as the tool applies them today, which would forbid a roof under another roof; moving only the overlap rule now; `chimney/distinct-footprint` with the wider press test kept as a tool habit.
6. A stored plan that already breaks a rule (section 10.4). Ruling: open it, list what breaks which rule, and change nothing. Not taken: repair on open. A feature that proposes fixes and asks the user which to apply comes later and is out of scope here.
7. The 3D view during a drag on a large project (section 12). Ruling: the plan never waits; the 3D view follows as fast as it can, skips steps, and ends on the final state. Not taken: update only when the pointer rests; hold the plan to the pace of the 3D view.
8. A wall run in the undo history (section 13). Ruling: each wall alone. A wall is committed as its own undo entry when it is placed, as ADR-0060 decided, and a run opens no transaction. Not taken: one transaction for the whole run; committing each wall and joining the run into one undo entry when it ends.
