# Remove and move any element through two shared commands: implementation plan

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing.

## Decisions the owner has made

1. **The house first** (decision 7 of section 15 of the element descriptor spec, 2026-12-07).
   After selection (slice 6) come the shared commands (this plan), then the inspector and the
   tools.
2. **Slices 6, 7, and 8 are built before the porch's fourth pull request** (project decision of
   2026-12-13).
3. **No release is cut between pull request 3 of the selection plan and this slice reaching
   `main`** (condition of ADR-0262). Until this plan's pull request 2 lands, Delete, the arrow
   keys, and a drag do nothing for a selection that holds only a chimney stack, a roof, or a
   porch.

ADR-0263 is written with this plan and is **accepted** as a project decision of 2026-12-13. It
records the points where this plan adds to the spec (see "Decisions in this plan"). The behavior
changes for existing kinds are listed in it for the owner's review.

---

**Goal:** Every element kind that stores something says, through its core descriptor, how to
remove its elements and how to move them. Two commands, `elements/remove` and
`elements/translate`, take a list of element references and call those functions. Delete, cut,
the arrow keys, and the drag of a selection dispatch them. A mixed delete is then one undo
step, and a stair, an underlay, a chimney stack, a roof, and a porch can be deleted, nudged,
and dragged like a wall. This is slice 7 of the element descriptor work, epics #688 and #689.

**Spec:** `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 5.3, 5.4, 8,
12.1, and the slice table of 14.2. Decision records: ADR-0005 (commands and the captured
inverse), ADR-0257 (element kinds and the element reference), ADR-0262 (the hit fields and the
selection of references), ADR-0136 (the drag of a group anchors on one point), ADR-0263
(written with this plan).

**Architecture:** `core/elements/element-edit.ts` holds the vocabulary: two optional functions,
`remove(project, ids)` and `translate(project, ids, delta)`, each pure, each returning a
project. Each kind writes them in a `*-edit.ts` file beside the kind, and its kind file gains
one line. `core/commands/handlers/element-commands.ts` holds the two handlers. A handler groups
the references by kind, passes the project through each kind's function, and assigns the
top-level slices that changed, so the captured inverse of ADR-0005 undoes the whole command in
one step. The handler receives the registry as a value and names no kind. In the editor,
Delete, cut, the nudge, and the selection drag read the selected references from the selection
store, keep those whose kind has the function, and dispatch one command.

**Tech stack:** TypeScript, the element kinds in `core/elements/` and `core/scene/`, the
command registry and the dispatcher in `core/commands/`, the selection store in
`bridge/selection/`, the plan canvas in `editor/plan/`, the editor commands in
`editor/commands/`, and Playwright for three journeys.

Line numbers below are as of `feat/select-any-element` at `6f62021f5`.

## What the user sees when this lands

| What changes on screen                                                                     | Cycles     |
| ------------------------------------------------------------------------------------------ | ---------- |
| Nothing, through pull request 1                                                            | 1 to 12    |
| Delete removes a stair, an underlay, a chimney stack, a roof, and a porch                  | 13         |
| A delete of walls, furniture, and anything else together is one undo step                  | 13         |
| Delete on a selection of rooms only is not offered (the command is disabled)               | 13         |
| Cut removes what it copied and leaves the rest of the selection in the document            | 14         |
| Cut on a lone opening removes nothing, since the clipboard cannot hold it without its wall | 14         |
| The arrow keys move furniture, stairs, underlays, stacks, roofs, and porches               | 15         |
| The arrow keys on a lone opening no longer leave an empty undo step                        | 15         |
| A drag of a mixed selection moves every element in it that can move, in one undo step      | 16         |
| The drag shows a box for each moving element that is not a wall or a dimension             | 17         |
| A selected stack, roof, or porch can be dragged                                            | 18         |
| An element selected in the 3D view on another floor is deleted or moved where it is stored | 13, 15, 16 |
| Nothing: the two older floor commands go                                                   | 19         |

## Global constraints

- Every change to the document goes through `dispatch(command)`. This plan adds two commands
  and removes two. It adds no stored field and no schema revision. `pnpm schema:check` must
  report no change.
- `core/` imports nothing outside `core/`. `core/scene/` and `core/elements/` import nothing
  from `core/commands/`, as today. `core/commands/handlers/element-commands.ts` imports only
  types from `core/elements/`. `tests/architecture/import-cycles.test.ts` stays green.
- A registry is passed as a value. `registerElementCommands` and `registerAllProjectCommands`
  take it as an argument with no default. The session is the one place that passes the built-in
  registry. In the editor the registry comes from `useElementKinds()`.
- A shared operation names no kind. The files under "No kind in the shared code" in "Review
  focus" must hold no kind id, no node prefix, and no import of a kind file.
- A kind's `remove` and `translate` are pure. They never write to the project they receive.
  They return the same project when nothing changed, and they keep the reference of every
  top-level slice, every floor, and every element they did not change.
- A handler reassigns whole top-level slices and deletes a key that the result no longer has
  (ADR-0005). A handler that throws is rolled back by the dispatcher.
- Every dispatch records an undo step, also when nothing changed. The editor therefore
  dispatches nothing when no selected element has the function, and nothing for a drag that
  ends where it began.
- The selection holds element keys. A node id is not a key: a chimney stack has one node for
  each floor and one key. Code that compares a selection to a node uses
  `elementKey(node.element)`.
- Wall ends are read through `wallPath`, `pathStart`, and `pathEnd`
  (`tests/architecture/wall-ends-through-the-path.test.ts`).
- Functions stay under 40 lines, files under 300 lines, and parameter lists at 3 or fewer. No
  magic numbers. A file on the ratchet list of `eslint.config.js` does not grow past its `max`.
  `editor/plan/plan-view.tsx` gains no line. The 300-line limit holds for test files too.
  "Test files and the line limit" names the file each cycle writes to.
- Method syntax for the descriptor fields (`remove?(project, ids): Project`), as the other
  fields have.
- Commit rules of `pnpm rgb:audit`: a `test:` commit changes only test assets (`*.test.*`,
  `*-test-support.*`, anything under `testing/`, `tests/`, or `e2e/`); a `feat:` or `fix:`
  commit follows it; a `refactor:` commit changes no test body. A test fix found in review
  lands as a `test:` commit. `docs:` and `test(e2e):` commits are exempt from the sequence.
  `src/e2e-storage-hook.ts` is not a test asset.
- Commit subjects describe the change in plain words. No cycle number and no milestone tag.
- No `git stash`. No `--no-verify`. Git writes need the sandbox off.

## Decisions in this plan

Each entry names the options where there was a real choice. ADR-0263 records the ones that
change the descriptor, the commands, or what a user sees.

1. **The two fields.** `remove(project, ids)` and `translate(project, ids, delta)`, both
   optional, both pure, as section 5.3 of the spec gives them. The spec leaves three points
   open, and this plan fixes them:
   - An id that names nothing is skipped. A selection may hold a wall and one of its own
     openings; the wall kind removes both, and the opening kind then finds nothing under that
     id. The result must not depend on the order of the kinds.
   - A function that changes nothing returns the project it received, so the handler assigns
     nothing.
   - A function keeps the reference of everything it does not change, so dirty tracking stays
     keyed by element.
2. **The command parameters carry no floor id.** Options: (a) `{ elements }` and
   `{ elements, delta }`, as the spec writes them; (b) add a `floorId`, as the two older floor
   commands have. Choice: (a). An element reference names an element in the building
   (ADR-0257), a stair and a chimney stack are not stored on a floor, and the selection store
   holds no floor. A kind stored on a floor looks for its ids on every floor. This changes one
   behavior: an element selected in the 3D view on a floor that is not the active one is now
   deleted or moved where it is stored. Before, the command ran on the active floor, found
   nothing, and left an empty undo step.
3. **One undo step.** Each command is one dispatch, so the captured inverse of ADR-0005 holds
   every slice the kinds changed, and one undo returns all of them. There is no transaction
   and no group of commands (spec, section 12.1).
4. **What goes with a removed element.**
   - A wall takes the openings it hosts, on its own floor. The cascade stays inside the wall
     kind's `remove` (spec, section 5.3).
   - A dimension holds two free points and is tied to no wall. It stays when a wall goes,
     unless it is selected too.
   - A chimney stack, a roof, and a porch take their paint entries, as their own remove
     commands do today. The optional key (`chimneys`, `roofs`, `porches`) goes when the list
     empties.
   - A wall's paint entries and the overrides of the rooms it bounded stay, as today with
     `floor/delete-entities`. That is an existing limit, not a change. An issue is filed for
     it (see "Records for pull request 2").
   - A stair, a furniture piece, and an underlay take nothing with them, as today.
5. **How each kind moves.**

   | Kind      | `remove`               | `translate`                                               |
   | --------- | ---------------------- | --------------------------------------------------------- |
   | wall      | yes, with its openings | both ends, through the wall path                          |
   | room      | no (derived)           | no (derived)                                              |
   | opening   | yes                    | no                                                        |
   | dimension | yes                    | `start` and `end`; `offset` stays                         |
   | stair     | yes                    | `position`                                                |
   | furniture | yes                    | `position`                                                |
   | underlay  | yes                    | `placement.offset`                                        |
   | chimney   | yes, with its paint    | `position` (the whole stack, on every floor it crosses)   |
   | roof      | yes, with its paint    | the `start` of every outline edge                         |
   | porch     | yes, with its paint    | the `start` of every outline edge; the steps ride an edge |
   - A wall that shares an end with a wall that is not selected moves alone, and the other
     wall stays, as `floor/translate-entities` does today. Options: (a) keep that; (b) stretch
     the neighbor so the corner holds. Choice: (a). Stretching is a different operation with
     its own rules for a T junction, and it belongs with the wall tools.
   - An opening rides its wall: its position is a distance along the host, so it needs no
     change when the wall moves.
   - **An opening has no `translate`.** Options: (a) no function, so an opening is left out of
     the shared move; (b) slide it along its host by the part of the delta that lies on the
     wall. Choice: (a). A `translate` sees only the ids of its own kind, so an opening whose
     wall is also selected would move twice with (b). The opening drag and the inspector field
     move an opening along its wall today and stay.
   - A room stores nothing. It has neither function, the editor leaves it out, and a
     selection of rooms only gets no Delete (spec, section 5.3).
   - A rigid move keeps every rule of a roof outline and a porch outline (closed, convex,
     counterclockwise). The handler checks once that the delta is finite.

6. **The handler skips what cannot be done and throws for what cannot be known.** A reference
   whose kind has no such function is skipped. A reference whose kind is not in the registry
   throws, and the dispatcher rolls back. Options for the first: (a) skip; (b) throw. Choice:
   (a), because a selection of a wall, its room, and its opening is the common case and a
   caller should not have to filter before it dispatches. The editor still filters, so that it
   dispatches nothing when nothing would remain.
7. **The per-kind commands stay.** `floor/remove-opening`, `floor/remove-furniture`,
   `floor/remove-underlay`, `floor/remove-dimension`, `project/remove-stair`,
   `project/remove-chimney`, `floor/remove-roof`, `floor/remove-porch`, and the per-kind move
   commands keep their callers in the inspector, the panels, and the single-element drags.
   Options: (a) keep them and pin the two writers together with a parity test; (b) rewrite
   each per-kind handler to call the kind's function; (c) delete them. Choice: (a). Option (b)
   passes the registry to every handler file and belongs with the command layer work (#686).
   Option (c) removes commands that panels use with a floor in hand. The parity test of cycle
   11 states that `elements/remove` of one element leaves the document that the per-kind
   command leaves.
8. **`floor/delete-entities` and `floor/translate-entities` go.** Section 5.3 of the spec says
   that the two element commands replace the lists in the transform handlers, and after
   cycles 13 to 18 no editor code dispatches the older two. Options: (a) remove them in the last cycle; (b) keep them
   registered. Choice: (a). A registered command with no caller is a second writer nobody
   tests through the editor. `floor/rotate-entities` and `floor/paste-entities` stay until the
   slice for copy, paste, and mirror (#428, #429). The command history is not stored, so no
   file names the two commands.
9. **No stored format change.** No field, no schema revision, no migration.
10. **Delete.** One `elements/remove` with every selected reference whose kind has `remove`,
    then the selection is cleared, as today. No dispatch and no change to the selection when
    none has it. The command is enabled when at least one selected reference can be removed,
    and it no longer needs an active floor.
11. **Cut removes what it copied.** The clipboard holds walls, the openings on them, and
    dimensions of the active floor. Options: (a) cut removes exactly those; (b) cut removes
    everything selected; (c) cut stays on the older command. Choice: (a). With (b) a cut of a
    wall and a roof would delete a roof that a paste cannot bring back. One case changes: an
    opening selected without its wall is not in the clipboard, so a cut no longer deletes it.
    The clipboard grows with the copy and paste slice.
12. **Nudge.** One `elements/translate` for the selected references whose kind has
    `translate`, one undo step for each key press, as today. Options: (a) as today; (b) merge
    a run of presses into one step with `coalesceWith`. Choice: (a). Merging changes undo for
    walls too and is not part of this slice.
13. **The selection drag.** The release dispatches one `elements/translate` with the selected
    references that can move. The snap anchor of ADR-0136 stays the start of the first ghost
    segment.
14. **The ghost of a moving element.** Options: (a) walls and dimensions keep their segments,
    and every other moving element shows the four sides of its `bounds`; (b) a new descriptor
    field that returns an outline for the drag; (c) no ghost for the other kinds. Choice: (a).
    It needs no new field, and the live drag feedback is the job of #686. The file that joins
    the two lists names the two kinds drawn as segments. It is editor code from before the
    registry and goes with the editor registry (slice 8).
15. **The single-element drags stay.** A lone furniture piece, a lone stair, and an underlay
    keep their own drag and their own command. Options: (a) keep them; (b) route them through
    the selection drag. Choice: (a). The furniture drag places freely with no wall snap, the
    stair move merges a run of drags, and the underlay move has a live preview. They apply
    only when one element is selected, so a mixed selection grabbed by its furniture piece
    already reaches the selection drag. A press on an underlay stays with the underlay move.
16. **No `useSelectedElements()` hook.** Every reader in this slice reads
    `getSelectedElements()` at the time of the event (a key press, a release). A hook that
    subscribes comes with the first reader at render time, which is the inspector of slice 8.
17. **`registerAllProjectCommands(registry, kinds)`.** Options: (a) a required second
    parameter; (b) a default of the built-in registry. Choice: (a). A default would make
    `core/commands/` import the built-in list and hide the registry from the callers. Nine call
    sites change: eight in test assets (seven files, since
    `register-all-project-commands.test.ts` calls it twice) and one in
    `session/editor-session/editor-session.ts` (line 79).

## Dependencies and gates outside this plan

| Gate                                                                                | State             | Affects                |
| ----------------------------------------------------------------------------------- | ----------------- | ---------------------- |
| The ten registered kinds, `testElementKind`, `expectKindToCarry` (#1354 and before) | on `main`         | pull request 1         |
| The selection store of element references (cycle 26 of the selection plan, #1359)   | in review         | pull request 2         |
| `plantProjectWithRoofAndChimney` and the journey of #1359                           | in review         | the journeys           |
| ADR-0263                                                                            | accepted          | pull request 1 starts  |
| Slice 8 (the editor registry)                                                       | no plan yet       | takes over decision 14 |
| Pull request 4 of the selection plan (the engine tag)                               | waits for 7 and 8 | nothing here           |
| The copy, paste, and mirror slice (#428, #429)                                      | no plan yet       | reads cycles 11 and 12 |
| No release before pull request 2 is on `main`                                       | standing          | release pull requests  |

**The branch.** This plan sits on `feat/remove-and-move-any-element`, which sits on
`feat/select-any-element` (#1359). Rebase it onto `main` after #1359 merges. Pull request 1 can
be built before that, since it touches only `core/`, one line of `session/`, and tests.

**Fake kinds in tests.** Both fields are optional, so `testElementKind` needs no new default
and no test with a fake kind breaks.

**Every registered command needs a sample.** `core/commands/testing/command-samples.ts` feeds
three tests that walk `fullRegistry().types()`: `commands-keep-schema.test.ts`,
`entrance-every-command.test.ts`, and `extensions-survive.test.ts`. A command that removes a
probed object also needs an entry in `core/commands/testing/command-removals.ts`. These files
are test assets and ride in the `test:` commits of cycles 11, 12, and 19.

**Pull request order.** Request 2 needs request 1 and #1359. If both are ready together, the
orchestrating session may land them as one pull request; the cycle order does not change.

## Baselines

| Baseline                                    | Change          | Refreshed in  |
| ------------------------------------------- | --------------- | ------------- |
| Every story baseline                        | must not change | requests 1, 2 |
| Every scene and live view baseline          | must not change | requests 1, 2 |
| `tests/performance/baseline-plan-draw.json` | must not change | requests 1, 2 |
| `home-*.png` of the visual regression spec  | must not change | requests 1, 2 |

The drag ghost shows only during a drag, and no story holds a drag. This plan adds no story.

## Test files and the line limit

The 300-line limit of `max-lines` holds for test files. It skips blank lines and comment
lines. The counts below are the lines that are not blank today. A cycle that would take a file
past the limit writes to the file named here, and no cycle adds a file to the ratchet list.

| Test file                                                  | Lines today | Cycles     | What happens                                                        |
| ---------------------------------------------------------- | ----------- | ---------- | ------------------------------------------------------------------- |
| `core/scene/older-kinds.test.ts`                           | 226         | 10         | six calls gain `edit`, about 10 lines                               |
| `core/scene/roof-kind.test.ts`                             | 268         | 10         | one call gains `edit`; no case is added                             |
| `core/scene/porch-kind.test.ts`                            | 213         | 10         | one call gains `edit`; no case is added                             |
| `core/commands/handlers/element-remove-command.test.ts`    | new         | 11         | the cases of `elements/remove` but the parity cases                 |
| `core/commands/handlers/element-remove-parity.test.ts`     | new         | 11, 19     | the nine parity cases; cycle 19 removes the wall case               |
| `core/commands/handlers/element-translate-command.test.ts` | new         | 12, 19     | the cases of `elements/translate`; cycle 19 removes the parity case |
| `core/commands/handlers/element-commands-test-support.ts`  | new         | 11, 12     | the shared document and the dispatcher                              |
| `editor/commands/editor-commands.test.ts`                  | 200         | 13         | its Delete cases and its helpers move out                           |
| `editor/commands/delete-selection-command.test.ts`         | new         | 13         | every Delete case                                                   |
| `editor/commands/editor-commands-test-support.ts`          | new         | 13         | `buildContext`, `sofaPiece`, `commandById`                          |
| `editor/plan/use-selection-keyboard.test.ts`               | 122         | 13, 14, 15 | gains the six cut cases; its nudge cases and its helpers move out   |
| `editor/plan/use-selection-keyboard-nudge.test.ts`         | new         | 15         | every nudge case                                                    |
| `editor/plan/selection-keyboard-test-support.ts`           | new         | 15         | the editor and the mount helpers                                    |
| `editor/plan/move-drag.test.ts`                            | 126         | 16         | three calls change; one case is added                               |
| `editor/plan/use-selection-move.test.ts`                   | 226         | 16, 18     | its nodes and press helpers move out; one case goes; none is added  |
| `editor/plan/use-selection-move-commit.test.ts`            | new         | 16         | the release cases of the hook                                       |
| `editor/plan/use-selection-move-grab.test.ts`              | new         | 18         | the press cases for the kinds that now move                         |
| `editor/plan/selection-move-test-support.ts`               | new         | 16         | the sample nodes, `pressAmong`, `pressAt`                           |
| `editor/plan/move-ghost.test.ts`                           | new         | 17         | the ghost cases                                                     |

A support file is a test asset for `pnpm rgb:audit` (`*-test-support.*`), so each move of a
helper rides in the `test:` commit of its cycle. If a new file still passes the limit, split it
by behavior and record the names under "Built notes".

## Order

| Pull request | Branch                                   | Cycles                              | Starts                    |
| ------------ | ---------------------------------------- | ----------------------------------- | ------------------------- |
| 1            | `feat/remove-and-move-any-element`       | 1 to 12, the records of request 1   | ADR-0263 accepted         |
| 2            | `feat/delete-nudge-and-drag-any-element` | 13 to 19, the journeys, the records | after request 1 and #1359 |

| Lane               | May edit                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1, the core lane   | `core/elements/`, `core/scene/*-edit*`, `core/scene/*-kind*` (with `older-kinds.test.ts`), `core/model/paint*`, `core/commands/handlers/element-*`, `register-all-project-commands*`, `remove-paint-keys*`, `core/commands/testing/`, `core/index.ts`, `core/index.test.ts`, `session/editor-session/editor-session.ts` (line 79), the test callers of `registerAllProjectCommands`, `tests/architecture/selection-knows-no-kind.test.ts`  |
| 2, the editor lane | `editor/commands/`, `editor/shell/shell-providers.tsx`, `editor/plan/use-selection-keyboard*`, `use-selection-move*`, `move-drag*`, `move-ghost*`, `selection-move-test-support*`, `selection-keyboard-test-support*`, `plan-view.tsx` (one removed line), `core/commands/handlers/transform-commands*`, `core/commands/testing/`, `core/index.ts`, the tests that dispatch the two older commands, `tests/architecture/`, `e2e/`, `docs/` |

A lane that needs a file outside its fence, or a shared config file (`eslint.config.js`,
`package.json`, a workflow), stops and tells the orchestrating session. Name each worktree
without the text `scene-` (the Playwright project pattern matches it).

Local gate for every pull request: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`,
`pnpm test`, `pnpm build`, `pnpm schema:check`, and `pnpm rgb:audit --range origin/main..HEAD`.
Pull request 2 adds `pnpm build` followed by `pnpm exec playwright test --project=chromium`.

---

## Pull request 1: the edit fields and the two commands in core

No editor file changes. Nothing on screen changes.

### Cycle 1: the edit vocabulary, in core

**Files:**

- Test: `core/elements/element-edit.test.ts` (new).
- Source: `core/elements/element-edit.ts` (new), `core/elements/element-kind.ts` (the
  `extends` line), `core/index.ts`.

**Interfaces produced:**

```ts
// core/elements/element-kind.ts
export interface ElementKind<Node extends ElementSceneNode = ElementSceneNode>
  extends ElementHitFields<Node>, ElementEditFields {
  // id, createNodeDeriver, planPrimitives, label: unchanged
}

// core/elements/element-edit.ts
export interface ElementEditFields {
  /** The project without the elements of this kind that `ids` name. Pure. */
  remove?(project: Project, ids: readonly string[]): Project
  /** The project with the elements of this kind that `ids` name moved by `delta`. Pure. */
  translate?(project: Project, ids: readonly string[], delta: Point): Project
}

/** The references whose kind is registered and has `remove`, in their order. */
export function removableElements(
  kinds: ElementKindRegistry,
  elements: readonly ElementRef[],
): ElementRef[]

/** The references whose kind is registered and has `translate`, in their order. */
export function translatableElements(
  kinds: ElementKindRegistry,
  elements: readonly ElementRef[],
): ElementRef[]
```

Both fields are optional, so `ElementKind` can extend `ElementEditFields` here without a change
to any kind file or to `testElementKind`. The tests build their registries with
`testElementKind({ id, remove })`.

**RED:**

- `removableElements` keeps a reference whose kind has `remove` and drops one whose kind has
  none.
- It drops a reference whose kind is not in the registry.
- It keeps the order of the references and returns an empty list for an empty selection.
- The same three cases for `translatableElements` and `translate`.

**GREEN:** two filters over `kinds.kind(element.kind)`.

**Commits:** `test: specify which selected elements can be removed and moved`,
`feat: tell which selected elements can be removed and moved`, `refactor: ...`.

### Cycle 2: the helpers that keep unchanged slices, in core

**Files:**

- Test: `core/elements/project-slices.test.ts` (new).
- Source: `core/elements/project-slices.ts` (new).

**Interfaces produced:**

```ts
// core/elements/project-slices.ts
/** Every floor through `update`. The same project when every floor came back unchanged. */
export function mapFloors(project: Project, update: (floor: Floor) => Floor): Project

/** The items whose id is not in `ids`. The same array when none was removed. */
export function withoutIds<Item extends { id: string }>(
  items: Item[],
  ids: ReadonlySet<string>,
): Item[]

/** The items, with `update` applied to those in `ids`. The same array when none matched. */
export function mapIds<Item extends { id: string }>(
  items: Item[],
  ids: ReadonlySet<string>,
  update: (item: Item) => Item,
): Item[]
```

These are not exported from `core/index.ts`. The kind files of cycles 3 to 9 use them.

**RED:**

- `withoutIds` removes the named items and returns the given array when no id matches.
- `mapIds` replaces only the named items; every other item is the same object; the given
  array comes back when no id matches.
- `mapFloors` returns the given project when `update` returns each floor it received, and a
  project with a new `floors` array, and every other slice the same, when one floor changed.
- No function writes to its argument (the test freezes the input).

**GREEN:** three short functions.

**Commits:** `test: specify the helpers that keep unchanged project slices`,
`feat: add helpers that keep unchanged project slices`, `refactor: ...`.

### Cycle 3: removing and moving a chimney stack

**Files:**

- Test: `core/scene/chimney-edit.test.ts` (new).
- Source: `core/scene/chimney-edit.ts` (new, exports `chimneyEdit: ElementEditFields`).

**RED:**

- `remove` drops the named stack and keeps the others as the same objects.
- Removing the last stack leaves a project with no `chimneys` key.
- `remove` drops the paint entry of the stack (`surfaceKey({ kind: 'chimney', chimneyId })`)
  and keeps every other entry; a paint map that empties loses its `paint` key, as the built kind
  functions leave it (`withoutUnsetKeys`). The per-kind handler leaves `paint: undefined`.
- An id that names no stack returns the project it received.
- `translate` adds the delta to `position` and changes nothing else on the stack
  (`baseFloorId`, the measures).
- `translate` with an id that names no stack returns the project it received.
- Neither function writes to the project it receives (frozen input).

**GREEN:** `withoutIds`, `mapIds`, `translatePoint`, and `withoutPaintEntry` from
`core/model/paint.ts`.

**Commits:** `test: specify removing and moving a chimney stack as an element`,
`feat: remove and move a chimney stack as an element`, `refactor: ...`.

### Cycle 4: removing and moving a roof

**Files:**

- Test: `core/scene/roof-edit.test.ts` (new), `core/model/paint.test.ts`.
- Source: `core/scene/roof-edit.ts` (new, `roofEdit`), `core/model/paint.ts`,
  `core/commands/handlers/remove-paint-keys.ts`.

**Interfaces produced:**

```ts
// core/model/paint.ts
/** The paint map without the keys `isRemoved` matches. The same map when none matched; `undefined` when it empties. */
export function withoutPaintKeys(
  paint: Record<string, SurfaceTreatment> | undefined,
  isRemoved: (key: string) => boolean,
): Record<string, SurfaceTreatment> | undefined
```

**RED:**

- `withoutPaintKeys` drops the matching keys, returns the given map when none matches, and
  returns `undefined` when the map empties.
- `remove` finds the roof on whichever floor stores it and leaves the other floors as the same
  objects.
- Removing the last roof of a floor leaves that floor with no `roofs` key.
- `remove` drops every paint key of the roof (`isRoofPaintKey(key, roofId)`): planes, gable
  walls, and trim.
- `translate` adds the delta to the `start` of every outline edge and keeps each edge's `id`
  and `kind`, the pitch, and the overhangs.
- The moved roof still passes the roof rules: `checkedRoof` of `core/roof/roof-rules.ts`
  (line 73) does not throw for it and returns the roof it received, since a move keeps the
  winding.
- An id that names no roof returns the project it received, for both functions.

**GREEN:** `mapFloors`, `withoutIds`, `mapIds`, `withoutPaintKeys`. `removePaintKeys` in
`core/commands/handlers/remove-paint-keys.ts` now calls `withoutPaintKeys`, so the two paths
share the rule.

**Commits:** `test: specify removing and moving a roof as an element`,
`feat: remove and move a roof as an element`, `refactor: ...`.

### Cycle 5: removing and moving a porch

**Files:**

- Test: `core/scene/porch-edit.test.ts` (new).
- Source: `core/scene/porch-edit.ts` (new, `porchEdit`).

**RED:**

- `remove` finds the porch on whichever floor stores it; the last porch of a floor leaves no
  `porches` key; every paint key of the porch goes (`isPorchPaintKey(key, porchId)`).
- `translate` adds the delta to the `start` of every outline edge and keeps each edge's `id`,
  `kind`, and `roofEdge`.
- The steps are unchanged by a move: a step position is a distance along its edge.
- The supports, the railing, the roof, and `deckDrop` are unchanged by a move.
- An id that names no porch returns the project it received, for both functions.

**GREEN:** as the roof.

**Commits:** `test: specify removing and moving a porch as an element`,
`feat: remove and move a porch as an element`, `refactor: ...`.

### Cycle 6: removing and moving a wall

**Files:**

- Test: `core/scene/wall-edit.test.ts` (new).
- Source: `core/scene/wall-edit.ts` (new, `wallEdit`).

**RED:**

- `remove` drops the named wall and every opening whose `hostWallId` is that wall, on the
  wall's floor.
- An opening on another wall, a dimension, and every other wall are the same objects after
  the removal.
- `remove` finds a wall on a floor that is not the first, and leaves the other floors as the
  same objects.
- `remove` leaves `paint` and `roomOverrides` as the same objects (the existing limit of
  decision 4).
- `translate` adds the delta to both ends of the named wall. A wall that shares an end with
  it and is not named is the same object.
- An opening on the moved wall is the same object: it rides the wall.
- The test states the expected floors directly. The comparison with `floor/delete-entities`
  and `floor/translate-entities` is a case of cycles 11 and 12.
- An id that names no wall returns the project it received, for both functions.

**GREEN:** `mapFloors` over a floor function that returns the floor it received when it holds
none of the ids. Read the wall ends through `wallPath`, `pathStart`, and `pathEnd`. `WallPath`
is a `LinePath` only (`core/geometry/wall-path.ts`, line 11), so there is no curved case to
state.

**The arc wall lane.** Section 12.2 and risk 3 of the spec say that the arc wall work edits the
wall builder and the wall hit test, that the wall kind therefore moves last, and that its
descriptor wraps the wall functions without changing them. This cycle keeps to that.
`wall-edit.ts` is a new file, and this plan edits neither the wall builder nor the wall hit
test. The one wall file under `core/scene/` that it changes is `wall-kind.ts`, by one spread
line (cycle 10). By the owner's ruling the arc wall work waits for the element work (decision 6
of the element plan). The order of cycles 3 to 9 is
free: if that lane has started anyway, build this cycle last of the seven and agree the line in
`wall-kind.ts` with it first. When arc walls land, `translate` must move the whole path, and
that lane adds the case.

**Commits:** `test: specify removing and moving a wall as an element`,
`feat: remove and move a wall as an element`, `refactor: ...`.

### Cycle 7: removing an opening, and removing and moving a dimension

**Files:**

- Test: `core/scene/opening-edit.test.ts`, `core/scene/dimension-edit.test.ts` (both new).
- Source: `core/scene/opening-edit.ts` (`openingEdit`, `remove` only),
  `core/scene/dimension-edit.ts` (`dimensionEdit`), both new.

**RED:**

- An opening: `remove` drops the named opening on whichever floor stores it; its host wall is
  the same object; an id that names nothing returns the project it received.
- `openingEdit.translate` is `undefined`.
- A dimension: `remove` drops the named dimension. `translate` adds the delta to `start` and
  `end` and keeps `offset`.
- An id that names no dimension returns the project it received, for both functions.

**GREEN:** as above.

**Commits:** `test: specify removing an opening and removing and moving a dimension`,
`feat: remove an opening and remove and move a dimension as elements`, `refactor: ...`.

### Cycle 8: removing and moving a furniture piece and an underlay

**Files:**

- Test: `core/scene/furniture-edit.test.ts`, `core/scene/underlay-edit.test.ts` (both new).
- Source: `core/scene/furniture-edit.ts` (`furnitureEdit`), `core/scene/underlay-edit.ts`
  (`underlayEdit`), both new.

**RED:**

- A furniture piece: `remove` drops it on whichever floor stores it. `translate` adds the
  delta to `position` and keeps the rotation, the elevation, and the catalog reference.
- An underlay: `remove` drops it. `translate` adds the delta to `placement.offset` and keeps
  the scale, the rotation, `opacity`, `visible`, and `source`.
- Two pieces on two floors named in one call both move.
- An id that names nothing returns the project it received, for all four functions.

**GREEN:** as above.

**Commits:** `test: specify removing and moving furniture and an underlay as elements`,
`feat: remove and move furniture and an underlay as elements`, `refactor: ...`.

### Cycle 9: removing and moving a stair

**Files:**

- Test: `core/scene/stair-edit.test.ts` (new).
- Source: `core/scene/stair-edit.ts` (new, `stairEdit`).

**RED:**

- `remove` drops the named stair from `project.stairs` and keeps the others as the same
  objects. The `stairs` key stays, as an empty list, when the last one goes (the field is
  required).
- `translate` adds the delta to `position` and keeps `connection` and the run.
- `floors` is the same array after both functions.
- An id that names no stair returns the project it received, for both functions.

**GREEN:** `withoutIds` and `mapIds` on `project.stairs`.

**Commits:** `test: specify removing and moving a stair as an element`,
`feat: remove and move a stair as an element`, `refactor: ...`.

### Cycle 10: a kind carries its edit fields

**Files:**

- Test: `core/elements/element-kind-test-support.ts` (`expectKindToCarry` gains `edit`),
  `core/elements/builtin-kinds.test.ts`, `core/scene/older-kinds.test.ts` (lines 72 to 111),
  `core/scene/chimney-kind.test.ts`, `core/scene/roof-kind.test.ts`,
  `core/scene/porch-kind.test.ts`.
- Source: nine `core/scene/*-kind.ts` files, each with one spread line. `room-kind.ts` gains
  nothing.

**Interfaces produced:**

```ts
// core/elements/element-kind-test-support.ts
export function expectKindToCarry<Node extends ElementSceneNode>(parts: {
  kind: ElementKind<Node>
  hit: ElementHitFields<Node>
  label: ElementLabel<Node>
  nodes: readonly Node[]
  /** Absent: the kind must carry neither function. */
  edit?: ElementEditFields
}): void
```

**RED:**

- `expectKindToCarry` asserts `kind.remove === edit.remove` and
  `kind.translate === edit.translate`, and that both are `undefined` when `edit` is absent.
- In `builtin-kinds.test.ts`, one table: wall, dimension, stair, furniture, underlay, chimney,
  roof, and porch have both functions; opening has `remove` and no `translate`; room has
  neither. The table is the only place that lists them.
- The chimney, roof, and porch kind tests pass their edit object to `expectKindToCarry`.
- `core/scene/older-kinds.test.ts` calls `expectKindToCarry` with no `edit` for wall, room,
  opening, dimension, stair, furniture, and underlay. In this `test:` commit six of those calls
  gain it: `edit: wallEdit`, `edit: openingEdit` (which has `remove` only), `edit: dimensionEdit`,
  `edit: stairEdit`, `edit: furnitureEdit`, and `edit: underlayEdit`. The room call stays
  without `edit`. Without this retrofit the six cases would break at GREEN, since an absent
  `edit` means that the kind carries neither function. With it they fail now and pass at GREEN,
  and the room case passes throughout.

**GREEN:** each kind file spreads its edit object: `...wallEdit`.

**Commits:** `test: specify that an element kind carries its remove and its translate`,
`feat: carry remove and translate on the element kinds`, `refactor: ...`.

### Cycle 11: the `elements/remove` command

**Files:**

- Test: `core/commands/handlers/element-remove-command.test.ts` (new, every case below but the
  parity cases), `core/commands/handlers/element-remove-parity.test.ts` (new, the nine parity
  cases), `core/commands/handlers/element-commands-test-support.ts` (new: a document with one
  element of each kind over two floors, and a dispatcher over a registry with the built-in
  kinds), `core/commands/handlers/register-all-project-commands.test.ts` (both calls pass
  `BUILTIN_ELEMENT_KINDS`; `REGISTERED_COMMAND_COUNT` 87 to 88, a row
  `['element-commands', REMOVE_ELEMENTS]`),
  `core/commands/testing/project-command-samples.ts` (a sample that removes
  `wall:wall-side`, `stair:<spareStair>`, `chimney:<spareChimney>`, `roof:<spareRoof>`, and
  `porch:<sparePorch>`), `core/commands/testing/command-removals.ts` (the objects that sample
  removes, with `Opening#<sideOpening>` for the cascade),
  `core/commands/testing/sample-results.ts` (`fullRegistry()` passes
  `BUILTIN_ELEMENT_KINDS`), and the other test callers of `registerAllProjectCommands`:
  `core/topology/redrawn-wall.test.ts`, `core/commands/handlers/entrance-commands.test.ts`,
  `entrance-carry.test.ts`, `tests/storage/conformance/conformance-documents.ts`,
  `tests/format/cleared-fields.test.ts`.
- Source: `core/commands/handlers/element-commands.ts` (new),
  `core/commands/handlers/register-all-project-commands.ts`,
  `session/editor-session/editor-session.ts` (line 79), `core/index.ts`.

**Interfaces produced:**

```ts
// core/commands/handlers/element-commands.ts
export const REMOVE_ELEMENTS = 'elements/remove'

export interface RemoveElementsParams {
  elements: ElementRef[]
}

/** One command that removes every named element. Its description is "Delete". */
export function removeElements(elements: readonly ElementRef[]): Command<RemoveElementsParams>

export function registerElementCommands(
  registry: CommandRegistry<Project>,
  kinds: ElementKindRegistry,
): CommandRegistry<Project>

// core/commands/handlers/register-all-project-commands.ts
export function registerAllProjectCommands(
  registry: CommandRegistry<Project>,
  kinds: ElementKindRegistry,
): CommandRegistry<Project>
```

**RED:**

- A command with a wall, a furniture piece, a stair, a chimney stack, and a roof removes all
  five, and one undo returns the document it started from (deep equal).
- A redo after that undo removes them again.
- A wall and an opening on that wall, both named, are both removed without an error, and the
  result is the same for a registry in the built-in order and for one in the reverse order.
- A reference whose kind has no `remove` (a room) is skipped and the others are removed.
- A reference whose kind is not in the registry throws, and the document is unchanged.
- A command whose references name nothing changes no top-level slice: every slice of the
  project is the same object as before.
- A slice that no kind changed is the same object after the command (`meta`, and `stairs`
  when no stair was named).
- Removing the last chimney stack leaves no `chimneys` key, and undo brings the key back.
- Parity, one case for each of opening, dimension, furniture, underlay, stair, chimney, roof,
  and porch: `elements/remove` of one element leaves a document deep equal to the one the
  per-kind remove command leaves. For a wall, the same against `floor/delete-entities`. These
  nine cases are the whole of `element-remove-parity.test.ts`.
- A fake kind (`testElementKind({ id: 'thing', remove })`) receives exactly its own ids, in
  the order of the references, and the project.
- `registerAllProjectCommands` registers 88 commands, none twice.

**GREEN:** the handler builds a map from kind id to ids, walks `kinds.kinds` in order, and
passes the project through each `remove`. A private `assignChangedSlices(state, next)` then
writes each key of `next` whose value is not the one `state` has, and deletes each key of
`state` that `next` lacks. The kind functions receive `state` itself: the capture proxy has no
read trap, so reads and spreads see the real project. Keep `apply` under 40 lines by keeping
the grouping and the assignment as two private functions; the translate handler of cycle 12
reuses both.

**The architecture test.** The `test:` commit adds `core/elements/element-edit.ts`,
`core/elements/project-slices.ts`, and `core/commands/handlers/element-commands.ts` to
`SHARED_FILES` of `tests/architecture/selection-knows-no-kind.test.ts`. The entries ride
beside the failing cases of this cycle, as the selection plan did in its cycle 26.

**Commits:** `test: specify one command that removes any elements`,
`feat: remove any elements with one command`, `refactor: ...`.

### Cycle 12: the `elements/translate` command

**Files:**

- Test: `core/commands/handlers/element-translate-command.test.ts` (new; it reads the document
  and the dispatcher of `element-commands-test-support.ts`),
  `register-all-project-commands.test.ts` (count 88 to 89),
  `core/commands/testing/project-command-samples.ts` (a sample that moves `wall:wall-main`,
  `furniture:furniture-main`, `chimney:<mainChimney>`, and `roof:<mainRoof>` by a named
  delta).
- Source: `core/commands/handlers/element-commands.ts`, `core/index.ts`.

**Interfaces produced:**

```ts
// core/commands/handlers/element-commands.ts
export const TRANSLATE_ELEMENTS = 'elements/translate'

export interface TranslateElementsParams {
  elements: ElementRef[]
  delta: Point
}

/** One command that moves every named element by `delta`. Its description is "Move". */
export function translateElements(
  elements: readonly ElementRef[],
  delta: Point,
): Command<TranslateElementsParams>
```

**RED:**

- A command with a wall, a dimension, a furniture piece, a stair, an underlay, a chimney
  stack, a roof, and a porch moves all eight by the delta, and one undo returns the document
  it started from.
- A wall and an opening on it, both named: the wall moves, the opening is the same object,
  and no error is thrown (the opening kind has no `translate`).
- A room reference is skipped.
- A delta with a `NaN` or an infinite part throws, and the document is unchanged.
- A zero delta changes no top-level slice.
- A reference whose kind is not in the registry throws.
- Parity: for walls and dimensions of one floor, the document equals the one
  `floor/translate-entities` leaves.
- The moved document passes the schema (the sample covers this through
  `commands-keep-schema.test.ts`).
- `registerAllProjectCommands` registers 89 commands.

**GREEN:** the same grouping and the same assignment as cycle 11, with the delta check first
(`requireRule` with `Number.isFinite`) and an early return for a zero delta.

**Commits:** `test: specify one command that moves any elements`,
`feat: move any elements with one command`, `refactor: ...`.

### Records for pull request 1 (a `docs:` commit)

- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, section 5.3: one sentence
  each for the three points of decision 1, the absent floor id, and the opening without
  `translate`, each with a pointer to ADR-0263. The ADR is the record that allows the spec
  change.
- The same spec, the slice table, the row of slice 7 (line 813). It reads "with `remove` and
  `translate` on every kind that stores something". Change it to give `remove` to every kind
  that stores something and `translate` to each of them but the opening, with "(ADR-0263)".
  It lands in this pull request, with the kinds, so the spec and the code agree on `main`.
- `docs/plans/2026-12-07-element-descriptors-and-scene-view.md`: the outline row of slice 7
  points to this plan and gives the real cycle count.
- `docs/plans/2026-12-13-element-selection-and-hit-test.md`: the gate table row for slice 7
  reads "planned" with this file's name.

## Pull request 2: delete, nudge, and drag through the element commands

### Cycle 13: Delete removes every selected element in one step

**Files:**

- Test: `editor/commands/delete-selection-command.test.ts` (new, every Delete case),
  `editor/commands/editor-commands-test-support.ts` (new: `buildContext`, `sofaPiece`, and
  `commandById` move here from `editor-commands.test.ts`, and the context gains `kinds`),
  `editor/commands/editor-commands.test.ts` (keeps the undo, redo, deselect, and palette
  cases; its Delete cases, lines 133 to 209 and the second `describe` at line 233, move to the
  new file in this commit), and the tests that build a
  `CommandContext` (`editor/plan/use-selection-keyboard.test.ts`,
  `editor/commands/entrance-commands.test.ts`,
  `editor/commands/command-palette-registered-commands.test.tsx`): each context gains
  `kinds`.
- Source: `editor/commands/command.ts` (`CommandContext` gains
  `kinds: ElementKindRegistry`), `editor/commands/editor-commands.ts`,
  `editor/shell/shell-providers.tsx` (line 67), `editor/commands/command-palette.tsx` (line
  192), `editor/commands/command-bar.tsx` (line 28). Each of the three reads
  `useElementKinds()`.

**RED:**

- A selection of a wall, a furniture piece, a stair, an underlay, a chimney stack, a roof, and
  a porch: Delete dispatches exactly once, and the command equals
  `removeElements(<those seven references, in selection order>)`.
- With a real session, one undo after that Delete returns the document it started from.
- The selection is empty after the Delete.
- A selection of two furniture pieces is one dispatch (today it is two).
- A selection of a wall and a room: the command names the wall only.
- A selection of rooms only: no dispatch, the selection is unchanged, and
  `isEnabled(context)` is false.
- `isEnabled` is true with a removable selection and no active floor.
- The case "dispatches nothing when the selection holds only kinds that cannot be deleted
  yet" is replaced by the first case. The case "removes a selected furniture piece and a
  selected wall together" now expects one command.
- The other Delete cases of today move to the new file and hold: a lone wall, a lone furniture
  piece, a furniture piece beside a selected element of another kind with the same id, and the
  piece the furniture tool just placed.
- A context whose registry is a fake with one kind without `remove`: no dispatch. This shows
  that the command reads the registry and names no kind.

**GREEN:** `removableElements(context.kinds, context.selection.getSelectedElements())`; return
when it is empty; dispatch `removeElements`; clear the selection. `editor-commands.ts` drops
its imports of `selectedEntityIds`, `deleteEntities`, and `removeFurniture`.

**The architecture test.** The `test:` commit adds `editor/commands/editor-commands.ts` to
`SHARED_FILES`. The file may pass the check already, since it reaches furniture through a
helper; the entry rides beside the failing cases and holds the file to the rule from here on.
The `feat:` commit removes `selectedFurnitureIds` and its import of
`editor/plan/selected-furniture.ts`.

**Commits:** `test: specify that Delete removes every selected element in one step`,
`feat: delete every selected element in one undo step`, `refactor: ...`.

### Cycle 14: cut removes what it copied

**Files:**

- Test: `editor/plan/use-selection-keyboard.test.ts`.
- Source: `editor/plan/use-selection-keyboard.ts`.

**RED:**

- Cut with a wall, an opening on it, and a dimension selected writes the clipboard as today
  and dispatches one `removeElements` with the wall, each copied opening, and the dimension.
- Cut with a wall and a roof selected: the command names the wall and its copied openings
  only, and the roof is still in the document.
- Cut with a wall selected on a floor that is not the active one: the snapshot of the active
  floor is empty, so nothing is dispatched.
- Cut with one opening selected and not its wall: the snapshot holds no opening, so nothing is
  dispatched and the opening stays. Today the opening is deleted without being copied.
- Cut with a roof only: no clipboard write, no dispatch.
- The selection is empty after a cut that removed something, as today.

**GREEN:** build the references from the snapshot (`walls`, `openings`, `dimensions`) with the
kind ids that `pastedSelection` already imports; dispatch `removeElements`. This file names
kinds for the clipboard and stays off the list of shared files.

**Commits:** `test: specify that cut removes what it copied through the element command`,
`feat: cut through the element remove command`, `refactor: ...`.

### Cycle 15: the arrow keys move every selected element that can move

**Files:**

- Test: `editor/plan/use-selection-keyboard-nudge.test.ts` (new; the two nudge cases of
  `use-selection-keyboard.test.ts`, lines 103 to 127, move here),
  `editor/plan/selection-keyboard-test-support.ts` (new: `buildEditorWithSelectedWall`,
  `mountKeyboardOwners`, and `mountSelectionKeyboard` move here, for both test files).
- Source: `editor/plan/use-selection-keyboard.ts` (the context gains `kinds` from
  `useElementKinds()`).

**RED:**

- ArrowRight with a wall, a furniture piece, and a chimney stack selected dispatches one
  `translateElements(<the three references>, { x: 100, y: 0 })`.
- Shift with an arrow key uses 1000 mm. Up adds to y and Down subtracts, as today.
- A selection of a wall and an opening on it: the command names the wall only.
- A selection of one opening, or of rooms only: no dispatch (today a lone opening leaves an
  empty undo step).
- Two presses are two dispatches.
- A focused button or field keeps its arrow keys, as today (`ownsKeystroke`).

**GREEN:** `translatableElements(ctx.kinds, ctx.selection.getSelectedElements())`; dispatch
when it is not empty. The floor lookup stays for the clipboard keys only. A nudge with no
active floor is no case of this cycle: it works today, since `activeFloor` falls back to the
first floor, so a test of it would pass before the code changes.

**Commits:** `test: specify that the arrow keys move every selected element that can move`,
`feat: nudge every selected element that can move`, `refactor: ...`.

### Cycle 16: the selection drag commits one element move

**Files:**

- Test: `editor/plan/move-drag.test.ts` (the three `endMoveDrag` calls, at lines 104, 125, and
  135, pass `elements` in place of `floorId` and `entityIds`),
  `editor/plan/use-selection-move-commit.test.ts` (new, the hook cases below),
  `editor/plan/selection-move-test-support.ts` (new: the sample nodes, `pressAmong`, and
  `pressAt` move here from `use-selection-move.test.ts`, and the harness stops passing
  `activeFloorId`). `use-selection-move.test.ts` gains no case.
- Source: `editor/plan/move-drag.ts`, `editor/plan/use-selection-move.ts`,
  `editor/plan/plan-view.tsx` (the `activeFloorId` line of the hook call goes).

**Interfaces produced:**

```ts
// editor/plan/move-drag.ts
export interface MoveDragCommit {
  /** The references the release moves. Empty gives no command. */
  elements: readonly ElementRef[]
  /** Optional, as today. The case at line 125 of the test passes none. */
  snap?: (point: Point) => Point
}
```

**RED:**

- `endMoveDrag` returns `translateElements(commit.elements, <the snapped delta>)`. The case
  "returns to idle and emits a translate command for the pointer delta" is rewritten to this.
- A release at the grab point returns no command, as today.
- An empty `elements` returns no command.
- In the hook: a drag of a selection of a wall and a furniture piece, grabbed by the wall,
  dispatches one command that names both.
- A selection of a wall and its room: the command names the wall only.
- The snapped delta is the one the ghost showed (the existing snap cases hold).

**GREEN:** the hook reads `useSelection()` and, at the release,
`translatableElements(kinds, selection.getSelectedElements())`. `moveFloorId` and the
`activeFloorId` dependency go. The JSDoc of `useSelectionMove` (line 188) names
`translateElements` and no longer says "walls and dimensions".

**The architecture test.** The `test:` commit adds `editor/plan/move-drag.ts` to
`SHARED_FILES`.

**Commits:** `test: specify that a selection drag commits one element move`,
`feat: commit a selection drag as one element move`, `refactor: ...`.

### Cycle 17: the drag ghost shows every element that moves

**Files:**

- Test: `editor/plan/move-ghost.test.ts` (new).
- Source: `editor/plan/move-ghost.ts` (new).

**Interfaces produced:**

```ts
// editor/plan/move-ghost.ts
/**
 * The segments a selection drag shows: the wall and dimension segments first, then the four
 * sides of the bounds of every other drawn, selected node whose kind has `translate`.
 */
export function moveGhostSegments(
  scene: MoveGhostScene,
  selectedIds: ReadonlySet<string>,
): readonly PreviewSegment[]

/** What the ghost reads: the selectables of the hit test, with the whole graph. */
export interface MoveGhostScene extends PlanSelectables {
  readonly graph: SceneGraph
}
```

`PlanSelectables` is the `{ graph, kinds, hiddenNodeIds }` object of
`editor/plan/plan-hit-test.ts`. Its `graph` is `Pick<SceneGraph, 'elements'>` (line 12), which
is enough for `drawnNodes` and too little for `selectionGhostSegments`, which reads
`graph.walls` and `graph.dimensions` (`selection-entities.ts`, lines 45 to 48). `MoveGhostScene`
narrows `graph` to the whole `SceneGraph`, so `scene` goes to `drawnNodes` as it is and
`scene.graph` goes to `selectionGhostSegments`. The hook already holds the whole graph
(`deps.graph` in `use-selection-move.ts`). `PlanSelectables` does not change.

**RED:**

- A selected wall and a selected dimension give the two segments `selectionGhostSegments`
  gives, in that order, and nothing else.
- A selected chimney stack adds four segments, the sides of `bounds(node)`, after the wall
  segments.
- A selected stack alone gives four segments, and the first starts at the low corner of its
  bounds. That point is the snap anchor of the drag.
- A selected roof, a porch, a stair, a furniture piece, and an underlay each give four
  segments.
- A selected opening and a selected room give none (their kinds have no `translate`).
- A hidden node of a kind drawn as a box gives none.
- A stack that crosses two floors gives one box, for the node the plan draws.
- A fake kind with `translate` and a node gives a box; the same kind without `translate`
  gives none.

**GREEN:** `selectionGhostSegments(scene.graph, selectedIds)` followed by the boxes. The two kinds
drawn as segments are one named list in this file (`DRAWN_AS_SEGMENTS`). The file is not on
the list of shared files, and the built notes say that it goes with the editor registry.

**Commits:** `test: specify the drag ghost of every element that moves`,
`feat: build the drag ghost from every element that moves`, `refactor: ...`.

### Cycle 18: a press on a selected stack, roof, or porch begins the drag

**Files:**

- Test: `editor/plan/use-selection-move-grab.test.ts` (new, the cases below; it reads
  `selection-move-test-support.ts`), `editor/plan/use-selection-move.test.ts` (the roof case
  at line 162 goes; no case is added).
- Source: `editor/plan/use-selection-move.ts`.

**RED:**

- A press on a selected chimney stack, with only the stack selected, begins a drag: the hook
  returns true and the ghost holds four segments.
- A drag of that stack by 500 mm to the right dispatches
  `translateElements([<the stack>], { x: 500, y: 0 })` when no snap target is near.
- The case "leaves a press on a selected roof to the click selection, since a roof cannot be
  moved" is replaced: a press on a line of a selected roof begins a drag.
- A press on a selected porch begins a drag.
- A press on a selected room, with rooms only selected, does not begin a drag (the ghost is
  empty).
- A press on an underlay never begins the selection drag, as today.
- A selection of a wall and a furniture piece, pressed on the furniture piece, begins the
  selection drag and the command names both.
- The ghost of a wall drag is unchanged for a selection of walls and dimensions only.

**GREEN:** `beginDrag` calls `moveGhostSegments` in place of `selectionGhostSegments`, with
`{ graph: deps.graph, kinds: handle.kinds, hiddenNodeIds: deps.hiddenNodeIds }`.

**Commits:** `test: specify that a selected stack, roof, or porch can be dragged`,
`feat: drag a selected stack, roof, or porch`, `refactor: ...`.

### Cycle 19: the two older floor commands go

**Files:**

- Test: `core/commands/handlers/transform-commands.test.ts` (the delete and translate cases
  go; the rotate and paste cases stay), `register-all-project-commands.test.ts` (count 89 to
  87; the row for `transform-commands` names `ROTATE_ENTITIES`),
  `core/commands/testing/floor-command-samples.ts` and `command-removals.ts` (the two
  entries go), `core/commands/handlers/element-remove-parity.test.ts` (the wall case against
  `floor/delete-entities` goes), `core/commands/handlers/element-translate-command.test.ts`
  (the parity case against `floor/translate-entities` goes; cycle 6 states the wall values
  directly), `core/commands/handlers/wall-end-reads-output.test.ts` (the import at line 13 and
  the dispatch at line 68 become `translateElements` with wall references),
  `editor/library/use-texture-apply.test.tsx` (the dispatches at lines 271 and 300 become
  `removeElements`), `core/index.test.ts` if it names them.
- Source: `core/commands/handlers/transform-commands.ts` (`TRANSLATE_ENTITIES`,
  `DELETE_ENTITIES`, their params, creators, handlers, and `deleteFloorEntities` go;
  `transformFloorEntities` stays for rotate), `core/index.ts`,
  `editor/plan/use-selection-move.ts` (only if the JSDoc at line 188 still names
  `translateEntities` after cycle 16).
- Not changed: `editor/plan/selection-entities.ts`. No function there loses every caller.
  `selectedEntityIds` stays for the clipboard keys (`use-selection-keyboard.ts`, line 143),
  `transformableEntityIds` for the rotate control (`editor/shell/inspector.tsx`, line 431),
  and `selectionGhostSegments` for `move-ghost.ts`.

**RED:** the `test:` commit removes the samples of the two commands, so "give sample
parameters to every registered command" fails while they are still registered, and the count
test fails at 87.

**GREEN:** remove the two commands. After this cycle
`grep -rn "delete-entities\|translate-entities\|deleteEntities\|translateEntities" core session bridge editor app tests e2e`
gives nothing. The grep reads comments too. Two comments name an older command today: line 6
of `editor/commands/editor-commands.ts`, which goes with the import in cycle 13, and the JSDoc
at line 188 of `editor/plan/use-selection-move.ts`, which cycle 16 rewrites.

**Commits:** `test: specify the command set without the floor delete and translate commands`,
`feat: remove the floor delete and translate commands that the element commands replace`,
`refactor: ...`.

### The journeys of pull request 2

Each is a `test(e2e):` commit. Each skips on WebKit where the planted project needs the
storage hook, as `select-a-roof-and-a-chimney-in-the-plan.spec.ts` does.

- `e2e/tests/journeys/delete-a-mixed-selection-in-one-undo.spec.ts` (new). Open
  `/?e2e-storage` with `plantProjectWithRoofAndChimney`. Draw a crossing marquee over the
  whole house with the `marquee` helper of `marquee-multiselect.spec.ts`. Expect the
  "Chimney 1" and "Roof 1" proxies and at least one `/^Wall \d+,/` proxy to be selected. Press
  Delete. Expect no wall proxy, no "Chimney 1", and no "Roof 1". Press the undo shortcut once.
  Expect all of them back, with the same wall count as before.
- `e2e/tests/journeys/delete-a-stair-and-an-underlay.spec.ts` (new). Add an upper floor and
  place a stair with the keyboard, as `e2e/tests/keyboard-authoring.spec.ts` does. Load an
  underlay through the Underlay launcher with `e2e/fixtures/underlay.png`, as
  `load-underlay-on-active-floor.spec.ts` does. Select the "Stair 1" proxy and press Delete:
  the proxy is gone. Select the "Underlay 1" proxy and press Delete: the proxy is gone. Two
  undo presses bring both back.
- `e2e/tests/journeys/nudge-and-drag-a-chimney-stack.spec.ts` (new). Open the planted
  project. Click the stack (canvas fraction `{ x: 0.5, y: 0.69 }`, as the selection journey
  does). Read the bounding box of the "Chimney 1" proxy. Press ArrowRight: the box has moved
  right. Undo: the box is back. Drag from the stack by a named pixel offset: the box has
  moved by about that offset. Undo once: the box is back.
- Add the journeys to `e2e/journey-coverage.json` if `pnpm integration:audit` asks for it.
- Run `delete-selection.spec.ts`, `marquee-multiselect.spec.ts`,
  `move-selection-on-active-floor.spec.ts`, `load-underlay-on-active-floor.spec.ts`,
  `move-underlay-live-preview.spec.ts`, `select-a-roof-and-a-chimney-in-the-plan.spec.ts`,
  `paste-on-active-floor.spec.ts`, and `place-furniture.spec.ts`, and read the job log for the
  word "flaky". CI runs all of `e2e/tests`, so run the whole chromium project once before the
  push.

### Records for pull request 2 (the `docs:` commits)

- ADR-0263: a dated note under "Status" that the editor part is built.
- ADR-0262: the first entry of "Known limits and follow-ups" (delete, nudge, and drag come
  with the next slice) gets a note that this slice closed it.
- `docs/plans/2026-12-13-element-selection-and-hit-test.md`: Risk 2 and the gate table row
  for slice 7 read "built".
- Dated notes on the three records that name the removed commands. They are written in this
  pull request and not left to a later curation pass. Each note goes under "Status", gives the
  date the removal lands, says that `floor/delete-entities` and `floor/translate-entities` are
  gone and that Delete, cut, the nudge, and the selection drag dispatch `elements/remove` and
  `elements/translate`, and points to ADR-0263. Each record's `updated` field takes that date,
  and `pnpm knowledge:index` must exit 0.
  - ADR-0040 (lines 76 to 77 and 113 name `translateEntities` and `deleteEntities`). The note
    also says that `rotateEntities` and the paste command stay.
  - ADR-0050 (lines 57 and 60 name `deleteEntities` as the dispatch of the Delete command).
  - ADR-0136 (line 126 names `translateEntities` as the commit of the drag). The note also
    says that the anchor rule holds and that an element drawn as a box gives its low corner.
- `docs/specs/2026-06-08-clipboard-and-transforms.md`: a dated note at the head of the section
  that holds lines 155 to 157, where the constants `TRANSLATE_ENTITIES` and `DELETE_ENTITIES`
  are. The note says that the two constants, their creators (lines 175 and 186), and the
  dispatches named at lines 314 and 322 to 323 were replaced by the element commands under
  ADR-0263, and that `ROTATE_ENTITIES` stays. The rest of the section stays as the record of
  the first design. ADR-0263 is the record that allows this spec change.
- Issues to file, each with milestone `1.0` unless the owner says it blocks the beta:
  1. A removed wall leaves its paint entries and the overrides of its rooms.
  2. A roof or a porch moved by the shared move is not checked against the walls it sat on (an
     attached porch edge keeps its kind when the porch leaves the wall).
  3. The per-kind remove handlers and the kind `remove` functions are two writers of one rule
     (add this to #686 as a comment if that issue already covers it).
  4. A run of nudges is one undo step for each key press.
  5. A wall moved by the shared move leaves the roof over it and a porch attached to it where
     they were, unless they are selected too. This is the reverse of issue 2, and
     `floor/translate-entities` does the same today.

### Built notes

- `core/scene/floor-outline-edit.ts` holds `floorOutlineEdit`, shared by the roof and the porch.
- `core/elements/project-slices.ts` gained `mapFloorLists`, `withoutUnsetKeys`, and the derived
  `FloorListKey`.
- `core/elements/edit-test-support.ts` holds the helpers the edit tests share.
- `element-commands.ts` gained `walkKinds`, which walks the kinds once for both commands.
- A fix drops an emptied `paint` key when a roof is removed (`fix: drop an emptied paint map when
removing a roof`).
- A fix makes a zero move still reject an unregistered kind (`fix: reject an unregistered kind
on a zero move`).
- A shared floor-list remove helper was tried twice and left out, because it needs an unsafe
  cast.

## Review focus

**No kind in the shared code.** These files hold no kind id, no node prefix, and no import of
a kind file: `core/elements/element-edit.ts`, `core/elements/project-slices.ts`,
`core/commands/handlers/element-commands.ts`, `editor/commands/editor-commands.ts`,
`editor/plan/move-drag.ts`. `tests/architecture/selection-knows-no-kind.test.ts` checks them.
`editor/plan/move-ghost.ts` and `editor/plan/use-selection-keyboard.ts` are not on the list,
for the reasons in decisions 14 and 11.

**Purity.** No `*-edit.ts` file assigns to a property of the project, a floor, or an element
it received. Each test freezes its input.

**Unchanged means the same object.** A reviewer checks, for each kind, that a floor without
any of the ids is returned as it came, and that `mapFloors` then returns the project as it
came. An extra spread here costs an undo entry that restores nothing and a redraw of a floor
that did not change.

**Parity.** The document after `elements/remove` of one element equals the document after the
per-kind command. The per-kind handlers leave `paint: undefined` on an emptied map and the kind functions drop
the key. `toEqual` treats both the same and nothing reads key presence, so the parity test does
not fail on it. The parity cases seed chimney, roof, and porch paint
(`core/commands/handlers/element-remove-parity.test.ts`). A difference in the optional list key
(an empty list against an absent key) still fails the schema test or the parity test.

**One dispatch.** Delete, cut, a nudge, and a drag release each call `dispatch` once or not at
all. No path dispatches a command that changes nothing.

**The registry is passed.** No file under `core/commands/` imports
`core/elements/builtin-kinds.ts`.

**Other floors.** A test for each floor-stored kind names an element on a floor that is not
the first.

## Risks

1. **A selection made in the 3D view now reaches another floor.** Delete on an element of a
   floor that is not shown in the plan removes it. The element was selected by a click on it
   in the 3D view, and the 3D view shows the removal, so the user sees the result. The undo
   step returns it. If the owner wants the active floor as a limit, the editor can filter the
   references by floor before it dispatches, without a change to the command.
2. **Two elements with one id on two floors.** Ids are random and unique in practice. Only
   roofs, porches, and chimneys are checked across floors. A file edited by hand with the
   same wall id on two floors would lose both walls to one delete. No command produces such a
   file.
3. **Two writers of one removal.** The per-kind handlers and the kind functions can drift.
   The parity cases of cycle 11 hold them together until #686.
4. **The capture proxy and a spread.** A kind function spreads `state`, which is the proxy.
   The proxy has only write traps, so the spread reads the real project. If the proxy gains a
   read trap later, `assignChangedSlices` still compares by identity and stays correct, but a
   test of cycle 11 (the unchanged slice is the same object) would catch a wrapped value.
5. **Arrow keys now move more.** A selected underlay, roof, or stack moves by 100 mm on an
   arrow key. Before, the key did nothing for them. A user who selected an underlay to
   calibrate it and then pressed an arrow key moves it; one undo returns it.
6. **A box is a coarse ghost.** A roof drags as its bounding box, not as its outline. The
   real preview is #686.
7. **The snap anchor of a lone stack is a corner of its box.** The stack snaps by its low
   corner, not by its center. This follows ADR-0136 as written. A better anchor is a later
   choice.
8. **`plan-view.tsx` is over the line limit.** Cycle 16 only removes a line from it, and no
   other cycle edits it.
9. **The cycle count is far above the outline.** The outline of the element plan gave about 4
   cycles for this slice. Nine kinds, two commands, and four editor paths give 19. Each is
   small.
10. **Removing two exported commands.** Nothing outside the repository can call them: the
    command history is not stored and there is no extension API for commands yet. The
    changelog of the next release lists the removal through the `feat:` subject.
11. **A moved wall leaves its roof and its porch behind.** A roof and a porch refer to no wall
    by id, so a nudge or a drag of a wall moves neither, and an attached porch edge then lies
    off the wall. A selection that holds all of them moves together. The older command
    behaves the same way, so nothing gets worse. Issue 5 of the records tracks it.

## Not in this plan

- Copy, paste, duplicate, rotate, and mirror for the new kinds (#428, #429). The clipboard
  and `floor/rotate-entities` and `floor/paste-entities` stay as they are.
- Live drag feedback that redraws the elements as they move (#686).
- An opening that slides along its wall on an arrow key.
- A wall move that stretches the walls joined to it.
- Paint and room override cleanup when a wall goes.
- A `useSelectedElements()` hook, an inspector for the new kinds, and the editor registry
  (slice 8).
- A stored-format change of any kind.
- Retiring the per-kind remove and move commands.

## Open conflicts

1. **Section 5.3 of the spec says "the handler assigns the slices that changed" and does not
   say how a key is removed.** This plan deletes a key that the result lacks, so the last
   chimney stack leaves no `chimneys` key, as `project/remove-chimney` does. ADR-0263 records
   it.
2. **The spec gives `translate` to "every kind that stores something", and an opening stores
   something.** This plan gives the opening no `translate` (decision 5). ADR-0263 records the
   reason, and the records of pull request 1 change the slice table row of the spec to match.
3. **The older commands took a floor id; the spec's parameters have none.** This plan follows
   the spec, and one behavior changes (decision 2, risk 1).
4. **The outline said about 4 cycles; this plan has 19** (risk 9).
5. **The outline's fence for this slice names `core/commands/`, `core/scene/*-kind.ts`, and
   the delete, nudge, and drag code of `editor/`.** This plan also edits `core/elements/`,
   `core/model/paint.ts`, one line of `session/`, three context sites in `editor/commands/`
   and `editor/shell/`, and `tests/architecture/`.
6. **Cut.** The task of the slice names delete, nudge, and drag. Cut also dispatched
   `floor/delete-entities`, so it moves too, and it removes only what it copied
   (decision 11).
7. **A required registry parameter on `registerAllProjectCommands`** changes nine call sites
   (decision 17). A default would change one.
