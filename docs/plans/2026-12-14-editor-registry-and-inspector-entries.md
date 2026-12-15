# The editor registry and the inspector entries: implementation plan

> **Execution:** build this cycle by cycle with the role-separated red-green-blue workflow in
> `CLAUDE.md` (`/test-first`, `/implement`, `/clean-code-review`, `/refactor`). The
> orchestrating session dispatches each role. A role agent does not dispatch another role.
> Every cycle below names its files, its test names, and its commits. This is slice 8 of the
> element series (section 14.2 of the design spec).

## Decisions the owner has made

1. **The order of the work.** The element series builds slices 6, 7, and 8, and then the
   porch lane builds its pull request 4 on top of slice 8. Slice 7 landed as #1367 on
   2026-12-14. This plan is slice 8.
2. **The best end state, not the least change.** Where a choice is open, the plan takes the
   end state the series wants and states the true trade. A deferral is allowed only when the
   later work needs no rework of this one.
3. **A deferral gets an issue.** Each one is filed with milestone `1.0` unless the owner says
   it blocks the beta.
4. **No logic behind a `build:` commit or a coverage exclusion.** Every piece of logic has a
   failing unit test first. A new entry in `coverage.exclude` is a must-fix finding.

## Decisions for the owner

Each item has a default, which the plan below is written for, and the alternative. The
numbers in parentheses point at "Decisions in this plan". The two lists number their items
differently, so this plan writes "owner item N" for this list and "decision N" for the other.

1. **Slice 8 creates `editor/elements/element-editor.ts` (decision 1).** The outline gave the
   file to slice 9, which is not built. Default: slice 8 creates it with `kind` and
   `Inspector`, and slice 9 adds `tool?` when it gives `ElementToolEntry` its shape.
   Alternative: build slice 9 first.
2. **The shape of `ElementInspectorProps` (decision 2).** The spec does not define it.
   Default: the element reference, all of its nodes in the building graph, the project, the
   graph, the active floor id, and `dispatch`. Alternative: only the element reference, with
   each section reading the rest from hooks, which makes a section harder to test and to
   show in a story.
3. **The title is the element's label (decision 6).** Default: the inspector title is the
   label the plan list and the 3D list read ("Wall 3", "Chimney 1", a room's name), for any
   one selected element. Cost: a named piece of furniture no longer shows the kind word in
   the title (a named room still does, since its label gives "Room Kitchen"), and the furniture heading locators of two journey files
   change. The title then repeats the text of the plan list and the 3D list. Alternative: a
   fixed `title` word on each entry ("Wall", "Roof"). That field stays the cheap way back if
   the kind word is wanted later, so the default closes nothing.
4. **Measure, anchor, and move ghost become optional fields of the editor entry (decisions 7
   and 8).** They go beyond section 5.7 of the spec, so ADR-0264 records them and the spec
   is amended under it. Alternative for the ghost: leave `DRAWN_AS_SEGMENTS` in editor code
   until #686 replaces the ghost with live drag feedback. Alternative for all three: fields
   of the core `ElementKind`, which would put a formatted screen-reader clause and a drag
   drawing into `core/`.
5. **A hidden dimension gives no ghost segment (decision 8).** Today a selected dimension
   that the view toggle hides still draws its ghost line during a drag. Default: it draws
   none, as a hidden box kind already does. Alternative: keep today's behavior with a
   special case.
6. **Two files of slice 7 do not go with slice 8 (decision 9).** Decision 20 of the slice 7
   plan sent `selection-key-actions.ts` and `selection-move-rules.ts` to the editor registry.
   Evidence against: the first names the clipboard kinds, which slice 13 (copy, paste,
   mirror) makes a descriptor field; the second names the underlay for the press that grabs
   it, which is pointer behavior and belongs to the tool entries of slice 9. Default: both
   stay off the list of shared files until those slices. ADR-0264 records the change, and
   the records of pull request 1 file one issue for each file. Alternative: add an entry
   field for each here, ahead of the slice that designs it.
7. **A refused rule reads at the field through a `RuleError` class in core (decision 11).**
   The chimney plan and the porch plan both require the rule's message at the field. Today a
   rule throws a plain `Error`, and the field shows "That change could not be applied".
   Default: `requireRule` throws `RuleError`, and the length field shows its message.
   Alternative: keep the general message.
8. **Two parts of the roof inspector are deferred with issues (decision 12).** The refit
   notice with "Refit to walls" (roof spec 7.1) needs two core functions that do not exist,
   and "the kind of the selected edge" (roof spec 12.1) needs edge selection from the roof
   handles. Neither is in the slice 1 acceptance list of the roof spec. Default: two issues,
   milestone `1.0`. Alternative: about three more cycles here for the refit.
9. **The plan is 27 cycles, not the 5 the outline guessed (open conflict 1).** The count
   comes from one cycle per inspector branch and from the roof and chimney fields.

ADR-0264 is assigned to this plan. The highest record in `docs/knowledge/decisions/` is
ADR-0263, and no remote branch holds a higher one. The ADR is written in the records commit
of pull request 1, not before.

---

**Goal:** the inspector looks up an editor entry for the kind of the selected element and
names no kind. The six branches of `SelectionInspector` become six entries. The roof and the
chimney stack get inspector sections. The plan's proxy list and the drag ghost read their
last per-kind parts from the same entries.

**Spec:** `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 5.6, 5.7,
10.1, and row 8 of the table in 14.2. For the fields:
`docs/specs/2026-12-04-roofs-and-porches.md` sections 3, 7.2, 12.1, and 12.4, and cycles 14
and 22 of `docs/plans/2026-12-05-chimney-stacks-across-floors.md`.

**Architecture:** a new folder `editor/elements/` holds the entry type, the registry, the
context, the list of built-in entries, and one folder for each kind. The inspector shell in
`editor/shell/inspector.tsx` resolves the one selected element, asks the registry for the
entry of its kind, and renders the entry's `Inspector`. The field components of today stay
in `editor/plan/`. The entries of the wall, the room, the opening, and the dimension also
carry the measure clause and the anchor of their proxy, and the wall and the dimension carry
their drag ghost.

**Tech stack:** TypeScript, React, Vitest with Testing Library, Storybook stories with
Playwright baselines, Playwright journeys.

Line numbers below are as of `main` at `99e0f7cdc`, the merge of #1367.

## What the user sees when this lands

| What the user sees                                                                     | Cycle   |
| -------------------------------------------------------------------------------------- | ------- |
| Nothing: the registry and the hook exist                                               | 1 to 3  |
| Nothing: the six sections of the inspector are pinned                                  | 4       |
| Nothing: the inspector asks the registry first                                         | 5       |
| Nothing: the wall, room, opening, dimension, furniture, and stair sections are entries | 6 to 11 |
| The inspector title is the element's label ("Wall 3", "Chimney 1", the name of a room) | 12      |
| A selected roof, stack, porch, or underlay has a title in the inspector                | 12      |
| Nothing: the three registration lists are checked against each other                   | 13      |
| Nothing: the proxy list reads the measure and the anchor from the entries              | 14, 15  |
| A drag no longer draws a ghost line for a dimension the view toggle hides              | 16      |
| Nothing: a broken rule throws its own error class                                      | 17      |
| A length the document refuses shows the rule's sentence at the field                   | 18      |
| A selected stack shows "Width", "Depth", "Angle (deg)", and "Height above roof"        | 19      |
| A selected stack shows "Base floor" with the floors by name                            | 20      |
| A stack with no roof over it shows "A chimney with no roof over it"                    | 21      |
| Nothing: the pitch reads as a rise in 12 or as degrees                                 | 22      |
| A selected roof shows the form buttons it can take and the form it has                 | 23      |
| A selected roof has "Turn ridge"                                                       | 24      |
| A selected roof shows "Pitch" in the project's units                                   | 25      |
| A selected roof shows "Overhang" and "Rake overhang"                                   | 26      |
| A selected roof shows "Plate height", "Use wall height", and a notice for a low plate  | 27      |

## Global constraints

- Every change to the document goes through `dispatch(command)`. This plan adds no command,
  no stored field, and no schema revision. `pnpm schema:check` must stay clean.
- Layers: `core/` imports no React. `editor/elements/` is editor code and may import
  `core/`, `bridge/`, `editor/plan/`, and `editor/design-system/`. No file outside
  `editor/elements/<kind>/` and `editor/elements/builtin-editors.ts` imports an entry of one
  kind.
- ESLint limits hold with zero problems: 40 lines for a function, 300 lines for a file, 3
  parameters, no magic numbers. No new lint exception.
- `editor/shell/inspector.tsx` has three lint exceptions at `eslint.config.js:333-335`
  (`max-lines` 403, `max-lines-per-function` 85, `complexity` 11). The test
  `tests/architecture/lint-exceptions.test.ts` fails when a cap is loose or an entry is
  stale. So every `feat:` or `refactor:` commit that changes the counted lines of the file
  sets each `max` to the measured value in the same commit, up or down, and removes an entry
  once the file meets the limit. Cycle 5 is the one commit that raises a value (`max-lines`).
  These edits to `eslint.config.js` are allowed. They carry no logic.
- `editor/shell/editor-shell.test.tsx` has two tight caps of the same kind
  (`eslint.config.js:373-379`: `max-lines` 331, `max-lines-per-function` 313). A `test:`
  commit cannot edit `eslint.config.js`, so the retrofit of cycle 12 leaves the counted lines
  of that file as they are.
- An export that a cycle deletes has no caller left in a test. The `test:` commit of the
  cycle changes every test file that calls it, and each such file is in the lane's fence.
  Before a GREEN that deletes an export, search the repository for the name.
- No new entry in `coverage.exclude` of `vite.config.ts`. Cycle 9 removes one
  (`'editor/plan/selected-dimension.ts'`, line 61).
- Commit rules of `pnpm rgb:audit`: a `test:` commit changes only test assets (`*.test.*`,
  `*-test-support.*`, `*.stories.tsx`, and anything under `testing/`, `tests/`, or `e2e/`).
  A `feat:` or `fix:` commit follows it. A `refactor:` commit changes no test body. A review
  fix to a test lands as `test:`. `docs:`, `build:`, and `test(e2e):` are exempt.
- A pinning cycle is a `test:` commit that passes when it lands, with no `feat:` after it.
  The reviewer breaks each pinned line by hand and sees the test fail before approving.
- A test file that is deleted or loses cases because its subject moves is changed in the
  `test:` commit of that cycle. The implementer never edits a test file.
- Every new `.tsx` file that exports a component has a co-located `<basename>.stories.tsx`.
  No entry is added to `scripts/story-coverage/uncovered-components.ts`.
- `editor/plan/plan-view.tsx` (556 lines) gains no line.
- US English in every name and text. No em-dashes. No names of other products.
- No `git stash`. No `--no-verify`. Git writes need the sandbox off.

## Decisions in this plan

1. **Slice 8 creates the entry type.** Options: (a) create
   `editor/elements/element-editor.ts` now with `kind` and `Inspector`; (b) wait for
   slice 9. Choice: (a). Slice 9 has no plan, and the porch lane needs
   `ElementEditor.Inspector` for its cycles 19 to 21. The `tool?` field is not declared
   until slice 9 defines `ElementToolEntry`, since an optional field of an undefined type
   would be a guess.
2. **The props of an inspector entry.** Options: (a) `element`, `nodes`, `project`, `graph`,
   `activeFloorId`, `dispatch`; (b) `element` only, the rest from hooks. Choice: (a). A
   section is then a plain function of its props, so its test and its story need no shell.
   `nodes` holds every node of the element in the building graph: one for most elements,
   one per floor for a stack, and two for an opening id that repeats on two floors.
3. **Which node a section edits.** Options: (a) the node on the active floor, else the first
   node; (b) the first node in the building graph. Choice: (a), through one helper. For the
   opening this is today's rule (`editor/plan/opening-inspector-context.ts:57`). For the
   other kinds it differs from today only when two floors hold one id, where today the
   first floor in order wins. A stack reads its stored record and uses the nodes only for
   the notice.
4. **Where the entries live.** Options: (a) `editor/elements/<kind>/<kind>-editor.ts` and
   `<kind>-inspector.tsx`, with the field components left in `editor/plan/`; (b) move every
   field component into the kind folders too. Choice: (a). It matches the files the porch
   plan names (`editor/elements/porch/porch-inspector.tsx`, `porch-editor.ts`). The move of
   the field components is about 40 files with no change in behavior, so it gets an issue.
5. **The order of the build.** The inspector first learns to ask the registry (cycle 5),
   with the six branches left as the fallback. Then one cycle per kind moves a branch into
   an entry and deletes it from `inspector.tsx`. Each cycle has a real failing test (the
   entry's own test file and "the built-in list holds it"), and the suite stays green
   between cycles.
6. **The title.** Options: (a) the element's label from `elementLabels`; (b) a fixed word on
   each entry. Choice: (a). The chimney plan already requires it ("The inspector title is
   the stack's label"), and it gives one name in the plan list, the 3D list, and the
   inspector. The title shows for any one selected element that has a label, also for a
   kind with no entry. A selected key whose element is gone has no title (today
   `componentTitleFor`, `inspector.tsx:448`, shows "Wall" for any key with the wall prefix).
7. **Measure and anchor.** Options: (a) optional fields `measure` and `anchor` of
   `ElementEditor`; (b) fields of the core `ElementKind`; (c) leave the two switches in
   `overlay-label.ts` and `overlay-anchor.ts`. Choice: (a). Decision 15 of the selection
   plan kept them in editor code "until the editor registry of slice 8". Four kinds use
   each field, so the two-kinds rule of spec section 3 holds. The clause is formatted text
   for a screen reader, which is editor work.
8. **The move ghost.** Options: (a) an optional field `moveGhost` of `ElementEditor`, used
   by the wall and the dimension; (b) leave `DRAWN_AS_SEGMENTS` until #686. Choice: (a).
   Decision 14 of the slice 7 plan sent the file to slice 8, and two kinds use the field.
   When #686 replaces the ghost with live drag feedback, the field goes with the ghost. The
   new code reads only drawn nodes, so a hidden selected dimension draws no ghost line. The
   move itself still moves it.
9. **`selection-key-actions.ts` and `selection-move-rules.ts`.** Options: (a) leave both off
   the shared list; (b) add `clipboard` and `grab` fields to the entry now. Choice: (a). The
   clipboard kinds are the subject of slice 13, and the underlay press is pointer behavior
   for slice 9. A field added here would be designed twice.
10. **The third registration list.** Section 5.6 of the spec wants a test over three lists.
    `tests/architecture/element-registrations.test.ts` gains `BUILTIN_ELEMENT_EDITORS` and
    two declared lists: kinds with no inspector by design (`underlay`), and kinds that wait
    for their inspector (`chimney`, `roof`, `porch` at first). A kind leaves the waiting
    list in the `test:` commit of the cycle that builds its entry.
11. **The rule's message at the field.** Options: (a) a `RuleError` class thrown by
    `requireRule`, with the two value rules of `assertValidChimney` moved onto
    `requireRule`; (b) show the message of any `Error` cause; (c) keep the general message.
    Choice: (a). Option (b) would show the text of a programming error to the user. The
    check for a missing base floor and the check for finite measures in `assertValidChimney`
    stay plain errors: the first message carries an id, neither is a sentence for a user,
    and no field can cause them. The class declares its fields and has no constructor
    parameter properties, because the pack command line tool loads core files under plain
    node (`scripts/pack/plain-node-load.test.mjs`).
12. **The scope of the roof section.** In: the form buttons, "Turn ridge", pitch, overhang,
    rake overhang, plate height with "Use wall height", and the low plate notice. Out, each
    with an issue: the refit notice and "Refit to walls", and the kind of the selected edge.
13. **The pitch field.** A pure helper formats and parses the pitch (a rise in 12 for an
    imperial project, degrees for a metric one), and one `PitchField` component uses it. The
    field refuses a value out of range itself, with a sentence in the unit it shows, because
    the core message ("The pitch must be above 0 and at most 5") is in rise over run. Both
    files sit in `editor/elements/`, not in the roof folder, so the porch inspector uses the
    same field.
14. **The whole parameter set.** `setRoofParameters` takes all four parameters
    (`core/commands/handlers/roof-commands.ts:89`). Each roof field dispatches the stored
    set with its one value changed. "Use wall height" dispatches the set with no
    `plateHeight` key.

## Dependencies and gates outside this plan

| Gate                                       | State               | Affects                |
| ------------------------------------------ | ------------------- | ---------------------- |
| Slice 7 (remove and move any element)      | landed, #1367       | the start of request 1 |
| Slice 9 (tool entries)                     | no plan yet         | adds `tool?` later     |
| Slice 10 (named arrays leave `SceneGraph`) | no plan yet         | takes `planIsEmpty`    |
| Slice 13 (copy, paste, mirror)             | no plan yet         | takes decision 9       |
| Porch views, pull request 4 (#79)          | parked on this plan | rebases on request 1   |
| Live drag feedback (#686)                  | open                | removes the ghost      |
| Roof handles and edge selection (#1034)    | open                | the edge kind field    |

**The branch.** Pull request 1 starts from `main` after #1367. Pull requests 2 and 3 start
from `main` after pull request 1 and may run as two lanes at once.

**The porch lane.** Cycles 19 to 21 of `docs/plans/2026-12-11-porch-views.md` need the entry
type, the registry, the `RuleError` message at the field, and the pitch field. They can
start after pull request 1 and reuse `PitchField` once pull request 3 lands. The porch entry
takes `porch` off the waiting list of the registration test.

**The thin roof lane.** #1352 changes `core/roof/roof-rules.ts`. Pull request 3 edits
`core/model/require-rule.ts`, not the rules file, so the two do not collide.

## Baselines

| Baseline                                              | Change          | Refreshed in    |
| ----------------------------------------------------- | --------------- | --------------- |
| `editor-inspector--nothing-selected-linux.png`        | must not change | requests 1 to 3 |
| `editor-inspector--wall-selected-linux.png`           | title text      | request 1       |
| The baselines of the stories in `editor/plan/`        | must not change | requests 1 to 3 |
| New: one or more per story file in `editor/elements/` | new             | requests 1, 3   |
| Every scene and live view baseline                    | must not change | requests 1 to 3 |
| `tests/performance/baseline-plan-draw.json`           | must not change | requests 1 to 3 |

Story baselines for Linux are refreshed on CI, not on the developer machine.

## Test files and the line limit

| File                                                 | Lines | Cycles            | What goes there                                          |
| ---------------------------------------------------- | ----- | ----------------- | -------------------------------------------------------- |
| `editor/elements/element-editor.test.ts`             | new   | 1                 | the registry                                             |
| `editor/elements/element-editor-test-support.tsx`    | new   | 1, 6, 16          | a test entry, a render helper, the built-in ghost        |
| `bridge/react/selection-context.test.tsx`            | 43    | 2                 | the hook                                                 |
| `editor/elements/selected-element.test.ts`           | new   | 3                 | the resolver                                             |
| `editor/shell/inspector-sections.test.tsx`           | new   | 4                 | pins on the six sections                                 |
| `editor/shell/inspector-entries.test.tsx`            | new   | 5, 12             | the lookup and the title                                 |
| `editor/shell/inspector-test-support.tsx`            | 91    | 5                 | a ready project and an editor registry                   |
| `editor/elements/builtin-editors.test.ts`            | new   | 6 to 11, 19, 23   | the list holds each entry                                |
| `editor/elements/<kind>/<kind>-inspector.test.tsx`   | new   | 6 to 11, 19 to 27 | one file per kind                                        |
| `editor/elements/<kind>/<kind>-editor.test.ts`       | new   | 14 to 16          | measure, anchor, ghost of one kind                       |
| `editor/shell/inspector-selection.test.tsx`          | 293   | 12                | gains no line; two headings read the label               |
| `editor/shell/inspector.test.tsx`                    | 156   | 7, 12             | loses the `PeriodTags` cases; the title case gets a wall |
| `editor/shell/editor-shell.test.tsx`                 | 494   | 12                | the title case gets a wall; no line more or less         |
| `editor/shell/editor-shell-test-support.tsx`         | 64    | 12                | a helper that draws one wall                             |
| `tests/architecture/element-registrations.test.ts`   | 48    | 13, 19, 23        | the third list                                           |
| `tests/architecture/selection-knows-no-kind.test.ts` | 119   | 13, 16            | more shared files, the kind id constants                 |
| `editor/plan/overlay-entities.test.ts`               | 244   | 14, 15            | reads the measure and the anchor from the entries        |
| `editor/plan/wall-drawing-output.test.tsx`           | 273   | 14, 15            | the wall case reads the wall entry                       |
| `editor/plan/overlay-label.test.ts`                  | 168   | 14                | deleted; its cases move to the entries                   |
| `editor/plan/overlay-anchor.test.ts`                 | 90    | 15                | deleted; its cases move to the entries                   |
| `editor/plan/move-ghost.test.ts`                     | 245   | 16                | a test entry gives the ghost; two cases read the entries |
| `editor/plan/selection-move-rules.test.ts`           | 154   | 16                | the grab scene holds the entries; two cases read them    |
| `editor/plan/wall-editing-geometry.test.ts`          | 340   | 16                | the ghost case reads the wall entry                      |
| `editor/plan/selection-entities.test.ts`             | 144   | 16                | loses the three ghost cases                              |
| `core/model/require-rule.test.ts`                    | new   | 17                | the error class                                          |
| `editor/plan/length-rejection-message.test.ts`       | 36    | 18                | the rule's message                                       |
| `editor/elements/pitch-entry.test.ts`                | new   | 22                | format and parse                                         |
| `editor/elements/pitch-field.test.tsx`               | new   | 25                | the field                                                |

`inspector-selection.test.tsx` is 7 lines under the limit. No cycle adds a case to it.

`overlay-entities.test.ts` gains about five cases in cycles 14 and 15. If it would pass the
limit, the new cases go to a new file `editor/plan/overlay-entities-entry-fields.test.ts`,
which the fence of request 2 covers. The retrofits in `wall-drawing-output.test.tsx`,
`selection-move-rules.test.ts`, and `wall-editing-geometry.test.ts` change calls and imports
and add no case.

## Order

| Pull request | Branch                             | Cycles   | Starts                      |
| ------------ | ---------------------------------- | -------- | --------------------------- |
| 1            | `feat/editor-registry`             | 1 to 13  | from `main` after #1367     |
| 2            | `feat/plan-reads-editor-entries`   | 14 to 16 | from `main` after request 1 |
| 3            | `feat/roof-and-chimney-inspectors` | 17 to 27 | from `main` after request 1 |

Worktrees are siblings under `vernacular.wt/`, and no worktree name holds the text `scene-`.

| Lane      | May edit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request 1 | `editor/elements/**`, `editor/shell/inspector*`, `editor/shell/editor-shell.test.tsx`, `editor/shell/editor-shell-test-support.tsx`, `bridge/react/selection-context*`, `bridge/index.ts`, `editor/plan/selected-dimension.ts`, `editor/plan/opening-inspector-context.ts`, `tests/architecture/element-registrations.test.ts`, `tests/architecture/selection-knows-no-kind.test.ts`, `e2e/tests/journeys/support.ts`, `e2e/tests/journeys/place-furniture.spec.ts`                                                                                                                                                     |
| Request 2 | `editor/elements/element-editor.ts`, `editor/elements/element-editor-test-support.tsx`, the `wall`, `room`, `opening`, and `dimension` folders of `editor/elements/`, `editor/plan/overlay-*`, `editor/plan/use-overlay-entities.ts`, `editor/plan/move-ghost*`, `editor/plan/selection-entities*`, `editor/plan/selection-move-rules.ts`, `editor/plan/selection-move-rules.test.ts`, `editor/plan/wall-editing-geometry.test.ts`, `editor/plan/wall-drawing-output.test.tsx`, `editor/plan/use-selection-move.ts`, `editor/plan/selection-move-test-support.ts`, `tests/architecture/selection-knows-no-kind.test.ts` |
| Request 3 | `core/model/require-rule*`, `core/commands/handlers/chimney-commands*`, `core/index.ts`, `editor/plan/length-rejection-message*`, `editor/elements/pitch-*`, the `chimney` and `roof` folders of `editor/elements/`, `editor/elements/builtin-editors*`, `tests/architecture/element-registrations.test.ts`, `e2e/tests/journeys/**`, `e2e/journey-coverage.json`                                                                                                                                                                                                                                                       |

A lane that needs a file outside its fence, or a shared config file (`eslint.config.js`,
`package.json`, a workflow), stops and tells the orchestrating session. `vite.config.ts` is a
shared config file too. Two edits are allowed without a stop: the `max` values and the
removal of the three `editor/shell/inspector.tsx` entries in `eslint.config.js` (request 1),
and the removal of line 61 of `vite.config.ts` (cycle 9).

Local gate for every pull request: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`,
`pnpm test`, `pnpm build`, `pnpm schema:check`, and
`pnpm rgb:audit --range origin/main..HEAD`. A pull request with a journey also runs
`pnpm build`, then `pnpm exec playwright test --project=chromium`, and
`pnpm integration:audit`.

## Pull request 1: the registry and the entries of the six kinds

### Cycle 1: the editor entry and its registry

**Files:**

- Test: `editor/elements/element-editor.test.ts` (new),
  `editor/elements/element-editor-test-support.tsx` (new).
- Source: `editor/elements/element-editor.ts` (new).

**Interfaces produced:**

```ts
// editor/elements/element-editor.ts
export interface ElementInspectorProps {
  readonly element: ElementRef
  /** Every node of the element in the building graph. */
  readonly nodes: readonly ElementSceneNode[]
  readonly project: Readonly<Project>
  readonly graph: SceneGraph
  readonly activeFloorId: string | null
  readonly dispatch: (command: Command) => void
}

export interface ElementEditor {
  readonly kind: string
  readonly Inspector: ComponentType<ElementInspectorProps>
}

export interface ElementEditorRegistry {
  readonly editors: readonly ElementEditor[]
  editor(kindId: string): ElementEditor | undefined
}

export function createElementEditorRegistry(
  editors: readonly ElementEditor[],
): ElementEditorRegistry

// editor/elements/element-editor-test-support.tsx
export function testElementEditor(overrides?: Partial<ElementEditor>): ElementEditor
```

The registry mirrors `createElementKindRegistry` (`core/elements/element-kind.ts:46`). It
throws `Element editor "<kind>" is registered twice`.

**RED:**

- 'lists the editors in the order given and finds each by its kind'
- 'gives undefined for a kind with no editor'
- 'throws when two editors share a kind'
- 'holds no editors and throws nothing when it is empty'

**Commits:** `test: specify the element editor registry`,
`feat: add the element editor entry and its registry`, `refactor: ...` or the empty marker.

### Cycle 2: the selected references as a hook

**Files:**

- Test: `bridge/react/selection-context.test.tsx`.
- Source: `bridge/react/selection-context.ts`, `bridge/index.ts` (line 30 exports the context
  and the two hooks of today).

**Interfaces produced:**

```ts
// bridge/react/selection-context.ts
export function useSelectedElements(): readonly ElementRef[]
```

It reads `store.getSelectedElements` through `useSyncExternalStore`, as `useSelectionIds`
reads `getSelectedIds`. The store returns the same array until the selection changes
(`bridge/selection/selection-store.ts:7`), so the snapshot is stable.

**RED:**

- 'gives the selected references in the order they were selected'
- 'renders again when the selection changes'
- 'throws when useSelectedElements is used outside a provider'

**Commits:** `test: specify the selected elements hook`,
`feat: add a hook for the selected element references`, `refactor: ...` or the empty marker.

### Cycle 3: the one selected element and its nodes

**Files:**

- Test: `editor/elements/selected-element.test.ts` (new).
- Source: `editor/elements/selected-element.ts` (new).

**Interfaces produced:**

```ts
// editor/elements/selected-element.ts
export interface SelectedElement {
  readonly element: ElementRef
  readonly kind: ElementKind
  readonly nodes: readonly ElementSceneNode[]
}

/** The one selected element with its kind and its nodes, or null. */
export function singleSelectedElement(
  elements: readonly ElementRef[],
  graph: Pick<SceneGraph, 'elements'>,
  kinds: ElementKindRegistry,
): SelectedElement | null

/** The node on the given floor, else the first node. */
export function nodeForFloor(
  nodes: readonly ElementSceneNode[],
  floorId: string | null,
): ElementSceneNode | undefined
```

The nodes are those of `nodesOf(graph, kind)` whose `element` is the same element
(`sameElement`, `core/index.ts:1221`). The tests use test kinds and a hand-built graph, as
`editor/plan/overlay-entities.test.ts` does. The file names no kind.

**RED:**

- 'gives the element, its kind, and its one node for a selection of one'
- 'gives every node of an element that has a node on two floors'
- 'gives null for an empty selection'
- 'gives null for a selection of two'
- 'gives null when no kind of the registry has the id of the reference'
- 'gives null when the graph holds no node of the element'
- 'gives no node of another kind with the same id'
- 'picks the node on the given floor' and 'picks the first node when none is on the given
  floor' (for `nodeForFloor`)

**Commits:** `test: specify the one selected element and its nodes`,
`feat: resolve the one selected element to its kind and nodes`, `refactor: ...` or the empty
marker.

### Cycle 4: pins on the six sections of the inspector

The six branches are about to move. The tests of today cover the titles, the furniture
section, the opening on two floors, and the dimension's "Remove". These pins cover the rest.

**Files:**

- Test: `editor/shell/inspector-sections.test.tsx` (new). It uses `renderInspector` of
  `editor/shell/inspector-test-support.tsx`.

**RED, the pins (each passes when it lands):**

- 'shows the thickness field and the finish section for one selected wall'
- 'changes the thickness of the selected wall and of no other wall'
- 'shows the name, the ceiling height, the character fields, and the finish section for one
  selected room'
- 'shows the length of a selected dimension'
- 'shows the angle field of a selected stair'
- 'shows the section of a wall on a floor that is not the active one'
- 'shows no section for two selected walls'
- 'shows no section for a selected key whose element is not in the document'

The reviewer breaks each one by hand: remove the branch in `SelectionInspector`
(`editor/shell/inspector.tsx:321`) that the pin reads, and see it fail. The last two pin an
absence, so removing a branch leaves them green. They break another way:

- 'shows no section for two selected walls': make `singleSelectedWallNode` (77) ignore the
  size of the selection and take the first selected id.
- 'shows no section for a selected key whose element is not in the document': make the same
  function give the first wall of the graph when it finds no wall with the id. The fixture
  of this case holds one wall under another id, so that the break has a wall to show.

**Commits:** `test: pin the six sections of the inspector`.

### Cycle 5: the inspector asks the registry for the selected kind

**Files:**

- Test: `editor/shell/inspector-entries.test.tsx` (new),
  `editor/shell/inspector-test-support.tsx`.
- Source: `editor/elements/builtin-editors.ts` (new),
  `editor/elements/element-editors-context.ts` (new), `editor/shell/inspector.tsx`,
  `eslint.config.js` (the `max-lines` value).

**Interfaces produced:**

```ts
// editor/elements/builtin-editors.ts
export const BUILTIN_ELEMENT_EDITORS: ElementEditorRegistry // empty in this cycle

// editor/elements/element-editors-context.ts
export const ElementEditorsProvider: Provider<ElementEditorRegistry>
export function useElementEditors(): ElementEditorRegistry // default: the built-in list

// editor/shell/inspector-test-support.tsx
export function renderInspectorOn(
  project: Project,
  options?: { editors?: ElementEditorRegistry },
): { selection: SelectionStore; session: EditorSession }
```

The context mirrors `editor/plan/element-kinds-context.ts`. `renderInspectorOn` takes a
ready project, for example `buildChimneyRoofProject()` of
`bridge/react/roof-harness-fixtures.ts:94` (roof id `roof`, stack id `stack`), and wraps the
inspector in `ElementEditorsProvider` when `editors` is given.

The tests give the registry a test entry for the roof kind, which has no branch today, and a
probe component that prints its props.

**RED:**

- 'shows the section of the entry for the kind of the one selected element'
- 'gives the section the element, its nodes, the project, the active floor, and a dispatch
  that changes the document'
- 'shows no section for a kind with no entry'
- 'shows no entry section for two selected elements'
- 'mounts a new section when another element of the same kind is selected'

**GREEN:** the lookup is a small component `EntrySection` in `editor/shell/inspector.tsx`,
not exported and outside `SelectionInspector` (321). It takes `session`, `graph`, and
`children`. It resolves the selection with `useSelectedElements()`, `useElementKinds()`, and
`singleSelectedElement`, reads `useActiveFloorId()`, and asks `useElementEditors()` for the
entry. With an entry it renders `<Entry.Inspector key={elementKey(element)} ... />`. With
none it renders its children. `Inspector` (465) wraps the `<SelectionInspector ... />` it
renders today (484) in `<EntrySection>`, so the six branches are the fallback and do not
change. `dispatch` is `session.dispatch`.

The three lint caps of the file are tight (`eslint.config.js:333-335`), and a branch added to
`SelectionInspector` could pass `complexity` and `max-lines-per-function`. With the lookup in
its own component those two values do not move. The file itself grows by the component, so
the `feat:` commit sets `max-lines` to the measured value, and cycles 6 to 11 lower it again.

**Commits:** `test: specify that the inspector shows the entry of the selected kind`,
`feat: look up the inspector section in the editor registry`, `refactor: ...` or the empty
marker.

### Cycle 6: the wall entry

**Files:**

- Test: `editor/elements/wall/wall-inspector.test.tsx` (new),
  `editor/elements/wall/wall-inspector.stories.tsx` (new),
  `editor/elements/builtin-editors.test.ts` (new),
  `editor/elements/element-editor-test-support.tsx`.
- Source: `editor/elements/wall/wall-inspector.tsx` (new),
  `editor/elements/wall/wall-editor.ts` (new), `editor/elements/builtin-editors.ts`,
  `editor/shell/inspector.tsx`, `eslint.config.js` (the caps).

**Interfaces produced:**

```ts
// editor/elements/wall/wall-editor.ts
export const wallEditor: ElementEditor // kind: WALL_KIND_ID, Inspector: WallInspector

// editor/elements/element-editor-test-support.tsx
/** Renders the entry's section on a session of the project, and renders again on a change. */
export function renderElementInspector(
  editor: ElementEditor,
  scene: { project: Project; element: ElementRef; activeFloorId?: string | null },
): { session: EditorSession }
```

`renderElementInspector` creates the session with `createEditorSession` of
`session/testing`, reads the nodes with `singleSelectedElement`, and wraps the section in the
providers the field components need (`EditorSessionProvider`, `SurfaceSelectionProvider`).

**RED:**

- 'shows the thickness of the wall in the "Thickness" field'
- 'changes the thickness on the floor of the wall'
- 'shows the wall finish section'
- 'reads the wall on the active floor when two floors hold the id'
- 'shows nothing when the wall has no node'
- in `builtin-editors.test.ts`: 'holds the wall editor'

**GREEN:** the section holds what the wall branch holds today: `WallThicknessEditor` with the
key `${node.id}:${node.thickness}` and `WallFinishSection` with
`treatmentFor={(ref) => resolveSurfacePaint(project, ref)}` and `recent={[]}`. The
preferences come from `preferencesForUnits(project.meta.units)` (`core/index.ts:671`), not
from `PREFERENCES_BY_UNITS` (`inspector.tsx:61`). If the two tables differ in a value, stop
and report. Deleted from `inspector.tsx`: `singleSelectedWallNode` (77), `WallInspector`
(168) with its props, and the wall branch.

**Commits:** `test: specify the wall editor entry`,
`feat: move the wall section of the inspector into its editor entry`, `refactor: ...` or the
empty marker.

### Cycle 7: the room entry

**Files:**

- Test: `editor/elements/room/room-inspector.test.tsx` (new),
  `editor/elements/room/room-inspector.stories.tsx` (new),
  `editor/elements/builtin-editors.test.ts`, `editor/shell/inspector.test.tsx` (the
  `describe('PeriodTags')` block at 139 and the import at line 4 leave).
- Source: `editor/elements/room/room-inspector.tsx` (new),
  `editor/elements/room/room-editor.ts` (new), `editor/elements/builtin-editors.ts`,
  `editor/shell/inspector.tsx`, `eslint.config.js`.

**RED:**

- 'shows the name and the ceiling height of the room'
- 'shows the purpose, the period, and the style fields under "Character and period"'
- 'shows the finish section with the number of rooms on the floor of the room'
- 'names a built-in period and style in the tags'
- 'shows nothing when the room has no node'
- the three `PeriodTags` cases, moved without a change of their bodies
- 'holds the room editor'

**GREEN:** `room-inspector.tsx` takes `RoomInspector` (242), `RoomMetadataEditors` (207),
`resolveDisplayName` (229), `roomsSharingFloor` (106), and the exported `PeriodTags` (189)
with their keys unchanged. The room's own node comes from `nodeForFloor`. The rooms on the
floor come from the `graph` prop. The file imports `editor/shell/inspector.css`, which keeps
the classes, so the story draws as the inspector does. Deleted from `inspector.tsx`: those
functions, `singleSelectedRoomNode` (92), the room branch, and `PREFERENCES_BY_UNITS` (61)
once it has no reader.

**Commits:** `test: specify the room editor entry`,
`feat: move the room section of the inspector into its editor entry`, `refactor: ...` or the
empty marker.

### Cycle 8: the opening entry

**Files:**

- Test: `editor/elements/opening/opening-inspector.test.tsx` (new),
  `editor/elements/opening/opening-inspector.stories.tsx` (new),
  `editor/elements/builtin-editors.test.ts`.
- Source: `editor/elements/opening/opening-inspector.tsx` (new),
  `editor/elements/opening/opening-editor.ts` (new), `editor/elements/builtin-editors.ts`,
  `editor/plan/opening-inspector-context.ts`, `editor/shell/inspector.tsx`,
  `eslint.config.js`.

**RED:**

- 'shows the opening on the active floor when two floors hold the id'
- 'shows the opening of another floor when the active floor has none with the id'
- 'changes the opening on the floor it was read from'
- 'passes the sibling openings of that floor'
- 'shows nothing when the document holds no opening with the id'
- 'holds the opening editor'

The two cases of `editor/shell/inspector-opening-floor.test.tsx` (29, 56) stay as they are
and must stay green.

**GREEN:** the section keeps the key `id:width:height:sillHeight:type`, the spread of
`selectedOpeningContext(selectedOpening, graph)`, `units`, and
`siblingOpenings={floorOpenings(project, floorId)}`. `singleSelectedModelOpening`
(`opening-inspector-context.ts:57`) takes a set of selection keys today. Its other caller is
`editor/commands/entrance-commands.ts`. Add a function beside it that takes the opening id,
and let the old one call the new one. The opening branch leaves `inspector.tsx`.

**Commits:** `test: specify the opening editor entry`,
`feat: move the opening section of the inspector into its editor entry`, `refactor: ...` or
the empty marker.

### Cycle 9: the dimension entry

**Files:**

- Test: `editor/elements/dimension/dimension-inspector.test.tsx` (new),
  `editor/elements/dimension/dimension-inspector.stories.tsx` (new),
  `editor/elements/builtin-editors.test.ts`.
- Source: `editor/elements/dimension/dimension-inspector.tsx` (new),
  `editor/elements/dimension/dimension-editor.ts` (new),
  `editor/elements/builtin-editors.ts`, `editor/shell/inspector.tsx`,
  `editor/plan/selected-dimension.ts` (deleted), `vite.config.ts` (line 61 removed),
  `eslint.config.js`.

**RED:**

- 'shows the length of the dimension in the units of the project'
- 'removes the dimension from its own floor'
- 'shows "Remove" unarmed after another dimension is selected'
- 'shows nothing when the dimension has no node'
- 'holds the dimension editor'

**GREEN:** the section renders `DimensionInspector` with `floorId`, `dimensionId` (the
element id), `length`, `units`, and `dispatch`, keyed by the node id.
`SelectedDimensionInspector` (283), the dimension branch, and the import of
`singleSelectedDimension` (53) leave `inspector.tsx`. `selected-dimension.ts` has no other
reader, so the file goes, and its line in `coverage.exclude` goes in the same commit.

**Commits:** `test: specify the dimension editor entry`,
`feat: move the dimension section of the inspector into its editor entry`, `refactor: ...` or
the empty marker.

### Cycle 10: the furniture entry

**Files:**

- Test: `editor/elements/furniture/furniture-inspector.test.tsx` (new),
  `editor/elements/furniture/furniture-inspector.stories.tsx` (new),
  `editor/elements/builtin-editors.test.ts`.
- Source: `editor/elements/furniture/furniture-inspector.tsx` (new),
  `editor/elements/furniture/furniture-editor.ts` (new),
  `editor/elements/builtin-editors.ts`, `editor/shell/inspector.tsx`, `eslint.config.js`.

**RED:**

- 'shows the fields of the piece on the floor of its node'
- 'finds a piece on a floor that is not the active one'
- 'mounts the fields again when the rotation or the name of the piece changes'
- 'keeps the fields mounted when the footprint changes'
- 'shows nothing when no floor holds the piece'
- 'holds the furniture editor'

**GREEN:** the section renders `FurnitureInspector` with `floorId`, `furniture`, and `units`,
keyed by `furnitureInspectorKey(furniture)`. The stored piece is read from the floor of the
node `nodeForFloor` gives. The furniture branch leaves `inspector.tsx`.
`SelectedFurniture` (131) and `singleSelectedFurnitureOnAnyFloor` (142) stay in this cycle:
`componentTitleFor` (448) calls the function at line 461 for the title "Furniture", and the
title cases (`inspector-selection.test.tsx:157` and `:186`) and the journey locators read
that title until cycle 12. Cycle 12 deletes both with `componentTitleFor`. The four cases of
`editor/shell/inspector-furniture.test.tsx` stay green.

**Commits:** `test: specify the furniture editor entry`,
`feat: move the furniture section of the inspector into its editor entry`, `refactor: ...` or
the empty marker.

### Cycle 11: the stair entry

**Files:**

- Test: `editor/elements/stair/stair-inspector.test.tsx` (new),
  `editor/elements/stair/stair-inspector.stories.tsx` (new),
  `editor/elements/builtin-editors.test.ts`.
- Source: `editor/elements/stair/stair-inspector.tsx` (new),
  `editor/elements/stair/stair-editor.ts` (new), `editor/elements/builtin-editors.ts`,
  `editor/shell/inspector.tsx`, `eslint.config.js`.

**RED:**

- 'shows the angle of the stair'
- 'rotates the stair with one command'
- 'mounts the field again when the rotation changes'
- 'shows nothing when the project holds no stair with the id'
- 'holds the stair editor'

**GREEN:** the section renders `StairInspector` with the stair of `project.stairs` and the
key `${id}:${rotation}`. `singleSelectedStair` (116) and the stair branch leave
`inspector.tsx`. After this cycle `SelectionInspector` holds the two hints only, and
`EntrySection` holds the lookup. The `max-lines-per-function` and `complexity` entries of
`inspector.tsx` in `eslint.config.js` are removed in the commit in which the file first
meets the plain limit, and the `max-lines` entry is removed in the same way.

**Commits:** `test: specify the stair editor entry`,
`feat: move the stair section of the inspector into its editor entry`, `refactor: ...` or the
empty marker.

### Cycle 12: the title is the element's label

**Files:**

- Test: `editor/shell/inspector-entries.test.tsx`,
  `editor/shell/inspector-selection.test.tsx` (lines 157 and 186: the heading names),
  `editor/shell/inspector.test.tsx` (line 59: a real wall),
  `editor/shell/editor-shell.test.tsx` (line 203: a real wall),
  `editor/shell/editor-shell-test-support.tsx`,
  `editor/shell/inspector.stories.tsx` (no change of code; its baseline changes).
- Source: `editor/elements/use-element-labels.ts` (new), `editor/shell/inspector.tsx`,
  `editor/plan/use-overlay-entities.ts` (in the `refactor:` commit).

**Interfaces produced:**

```ts
// editor/elements/use-element-labels.ts
/** The label of every element of the building graph, by element key. Memoized. */
export function useElementLabels(buildingGraph: SceneGraph): ReadonlyMap<string, string>

// editor/shell/editor-shell-test-support.tsx
/** Draws one wall on the ground floor through the session and gives its key (`wall:<id>`). */
export function addGroundWall(session: EditorSession): string
```

It holds what `editor/plan/use-overlay-entities.ts` does today in lines 23 to 28:
`useElementKinds()`, `useCatalogNames()`, and a memoized `elementLabels`.

**RED:**

- 'titles a selected wall with its label'
- 'titles a named room with its name'
- 'titles a piece of furniture with its name'
- 'titles a selected roof with its label, though no entry shows a section for it'
- 'shows no title for two selected elements'
- 'shows no title for a selected key whose element is not in the document'
- changed: 'shows the furniture editor for the piece the place-furniture tool just dropped'
  (`inspector-selection.test.tsx:186`) reads the heading by the label of the piece, not by
  the exact name 'Furniture'
- changed: 'shows the furniture section and its title for the key furniture:f1'
  (`inspector-selection.test.tsx:154`) expects the title "Chair" at line 157. `buildFurniture`
  names the piece (`editor/plan/furniture-inspector-test-support.tsx:22`), and the label of a
  named piece is its name (`core/scene/furniture-label.ts`).

Two more cases select a wall that the document does not hold. Today their title comes from
the key prefix alone, and under the label rule they would lose it. The implementer cannot
edit a test, so the `test:` commit gives each a real wall. Both pass before and after the
GREEN.

- 'shows a Wall component title in EB Garamond when a wall is selected'
  (`inspector.test.tsx:59`): `renderInspector` gets
  `{ walls: [createWall({ x: 0, y: 0 }, { x: 1000, y: 0 }, { id: 'w1' })] }`. The title
  "Wall 1" matches `/wall/i`.
- 'shows the selected state in the inspector' (`editor-shell.test.tsx:203`): the project of
  `renderEditorShell` has one empty floor (`editor-shell-test-support.tsx:35`). The new
  helper `addGroundWall` dispatches `addWall` (`core/index.ts:336`) on floor `g` and gives
  the element key of the new wall. Line 204 also takes `session` from `renderShell()`, line 205
  becomes `act(() => selection.select(elementRefOf(addGroundWall(session))))`, and the
  import at line 5 names the helper too. The file has no line more or less, so its two lint
  caps hold (see "Global constraints").

The case at `inspector-selection.test.tsx:131` selects a real stair, and its label
("Straight Stair 1") matches `/stair/i`. It stays as it is.

**GREEN:** the `<h3 className="inspector__component-title">` (`inspector.tsx:483`) shows
`labels.get(elementKey(element))` for the one selected element. `componentTitleFor` (448)
goes, and with it `SelectedFurniture` (131) and `singleSelectedFurnitureOnAnyFloor` (142),
which cycle 10 kept for the title.

**BLUE:** `use-overlay-entities.ts` reads `useElementLabels(buildingGraph)` in place of its
own memo.

**Commits:** `test: specify the element label as the inspector title`,
`feat: title the inspector with the label of the selected element`,
`refactor: read the element labels through one hook`.

### Cycle 13: pins on the three lists and on the shared files

**Files:**

- Test: `tests/architecture/element-registrations.test.ts`,
  `tests/architecture/selection-knows-no-kind.test.ts`.

**RED, the pins (each passes when it lands):**

In `element-registrations.test.ts`, with `BUILTIN_ELEMENT_EDITORS` imported from
`../../editor/elements/builtin-editors` and two new lists,
`HAS_NO_INSPECTOR = ['underlay']` and `WAITS_FOR_ITS_INSPECTOR = ['chimney', 'roof', 'porch']`:

- 'has a core kind behind every editor entry'
- 'has an editor entry or a place on a declared list for every core kind'
- 'keeps no kind on a declared list once the editor list holds its entry'

In `selection-knows-no-kind.test.ts`, `SHARED_FILES` gains `editor/shell/inspector.tsx`,
`editor/elements/element-editor.ts`, `editor/elements/selected-element.ts`,
`editor/elements/element-editors-context.ts`, and `editor/elements/use-element-labels.ts`.

The reviewer breaks each by hand: take the stair entry out of the list, add an entry for a
kind id that core does not have, put `wall` on the waiting list, and write a kind id into
`inspector.tsx`.

`element-registrations.test.ts` has no environment header, so it runs in jsdom, and the
import of the entry list with its `.tsx` sections works there.
`selection-knows-no-kind.test.ts` runs in the node environment, reads the text of the files
on its list, and imports no entry.

**Commits:** `test: pin the editor entries against the core kinds and the shell free of kinds`.

### The journeys of pull request 1

`test(e2e): read the furniture inspector by its label`. The heading locators at
`e2e/tests/journeys/support.ts:166` and `e2e/tests/journeys/place-furniture.spec.ts:29`, 37,
and 63 read `getByRole('heading', { name: 'Furniture' })`, an exact match. They change to
the label of the placed piece, or to a field of the furniture section ("Fit") where the
journey only needs to know the section is open. No new journey: the pull request shows no
new feature.

### Records for pull request 1 (a `docs:` commit)

- ADR-0264, written with `/adr`: the editor entry and its registry; the props of an
  inspector entry; the node a section edits; the label as the title, with the fixed `title`
  word as the way back; the third registration list with its two declared lists; slice 8
  creating the entry type before slice 9; the three optional fields that pull request 2
  adds (measure, anchor, move ghost), with the alternatives of decisions 7 and 8; the change
  in behavior that a hidden selected dimension draws no ghost segment; and the new home of
  the two files of decision 20 of the slice 7 plan (`selection-key-actions.ts` to slice 13,
  `selection-move-rules.ts` to slice 9), with the evidence of owner item 6.
- Section 5.7 of the design spec, amended under ADR-0264: `ElementInspectorProps`, the
  registry, the optional fields, and the note that `tool?` arrives with slice 9. Section 5.6
  names the two declared lists.
- A dated note on ADR-0262 and ADR-0263 under "Known limits and follow-ups": the inspector
  part is built.
- The gate rows: `docs/plans/2026-12-13-element-selection-and-hit-test.md` line 262,
  the "Slice 8" row of `docs/plans/2026-12-13-remove-and-move-any-element.md`, and
  `docs/plans/2026-12-11-porch-views.md` line 173.
- `ARCHITECTURE.md`: one paragraph on `editor/elements/` beside the paragraph on the builder
  registry (line 67).
- Issues, each with milestone `1.0` unless the owner says it blocks the beta. The plans of
  slices 13 and 9 cite issues 2 and 3 when they are written.
  1. Move the field components of each kind from `editor/plan/` into
     `editor/elements/<kind>/`.
  2. `editor/plan/selection-key-actions.ts` names the wall, the opening, and the dimension
     for the clipboard. The names become fields of the kind with copy, paste, and mirror
     (slice 13), and the file then joins the list of shared files.
  3. `editor/plan/selection-move-rules.ts` names the underlay for the press that grabs it.
     The rule moves to the tool entries (slice 9), and the file then joins the list of
     shared files.
- A comment on #688: the three lint exceptions of `editor/shell/inspector.tsx` are gone.
- `pnpm knowledge:index` exits 0.

### Built notes

Built on `feat/editor-registry`, cycles 1 to 13 and the journey commit, with the records in
ADR-0264. The owner items above are still open, so the build follows each default.

**As planned.** The interfaces of cycles 1, 2, 3, 5, 6, and 12 are as written. Cycles 4 and 13
are pin cycles: one `test:` commit each, with no `feat:` after it. `PREFERENCES_BY_UNITS` and
`preferencesForUnits` held the same two tables, so cycle 6 did not stop. The opening entry
reads its opening through `modelOpeningById` beside `singleSelectedModelOpening`, which now
calls it, and passes the floor of the node `nodeForFloor` gives. `editor/plan/selected-dimension.ts`
and its `coverage.exclude` line left in cycle 9. `resolveDisplayName`, `roomsSharingFloor`, and
`RoomMetadataEditors` moved to `editor/elements/room/room-inspector.tsx` as private functions,
and `PeriodTags` is exported from there with its three cases. `useElementLabels` is in
`editor/elements/use-element-labels.ts`, and the BLUE of cycle 12 made
`editor/plan/use-overlay-entities.ts` read it. `editor/shell/inspector.tsx` went from 493 lines
to 141, and all three of its lint exceptions are gone.

**What differs, and why.**

- `editor/elements/use-selected-element.ts` is new. The BLUE of cycle 5 moved the three hook
  calls of `EntrySection` into `useSelectedElement(graph)`, so that no hook is called inside an
  argument list and no empty kind id stands in for "no selection". It also kept the inspector
  under its `max-lines` cap. The file names no kind.
- `editor/elements/element-inspector-scene-test-support.tsx` is a second test support file. It
  holds `ElementInspectorScene`, the wrapper through which `renderElementInspector` reads the
  nodes again after each change. It is a test support file with no story, so
  `scripts/story-coverage/uncovered-components.ts` gained one entry for it. That differs from
  the story gate, which said no entry is added.
- A piece of furniture whose name is empty or only whitespace now falls back to the numbered
  kind label ("Furniture 1"), as a room does (commit 1eb361ed9).
- `RoomInspector` is split, and the new private `RoomBasicsEditors` holds the name and the
  ceiling height, to meet the 40-line limit for a function.
- The BLUE of cycles 6 and 7 typed `dispatch` as `Command` in
  `editor/plan/wall-thickness-editor.tsx` and in the five room field editors
  (`room-ceiling-height-editor.tsx`, `room-period-editor.tsx`, `room-purpose-editor.tsx`,
  `room-style-editor.tsx`, `room-sub-purpose-editor.tsx`). The fence of request 1 does not name
  these files. The change removed a widening cast in each entry and changes no behavior.
- The lint caps of `inspector.tsx` moved as follows. `max-lines` rose to 437 in cycle 5, fell to
  436 in its BLUE, and left in cycle 7. `max-lines-per-function` fell from 85 to 70, 55, and 42,
  and left in cycle 9. `complexity` stayed at 11 until cycle 12, when `componentTitleFor` left,
  so the last exception went in cycle 12 rather than cycle 11.
- Three review fixes landed as `test:` commits: the room kind named by its constant, a dimension
  length shown in imperial units, and the furniture case with no node named for what it checks.
- Two subjects differ from the plan: cycle 2 is `feat: read the selected elements as a hook`,
  and the BLUE of cycle 12 is `refactor: build overlay labels with the shared hook`.

## Pull request 2: the plan reads the measure, the anchor, and the ghost from the entries

### Cycle 14: the measure clause of a proxy

**Files:**

- Test: `editor/plan/overlay-entities.test.ts`,
  `editor/elements/wall/wall-editor.test.ts` (new),
  `editor/elements/room/room-editor.test.ts` (new),
  `editor/elements/opening/opening-editor.test.ts` (new),
  `editor/elements/dimension/dimension-editor.test.ts` (new),
  `editor/plan/overlay-label.test.ts` (deleted; eight of its nine cases move),
  `editor/plan/wall-drawing-output.test.tsx`,
  `editor/plan/overlay-element-fixtures-test-support.ts`.
- Source: `editor/elements/element-editor.ts`, the four `<kind>-editor.ts` files,
  `editor/plan/overlay-entities.ts`, `editor/plan/use-overlay-entities.ts`,
  `editor/plan/overlay-label.ts` (deleted).

**Interfaces produced:**

```ts
// editor/elements/element-editor.ts, added to ElementEditor
/** What a screen reader hears after the label, for example ", 3.2 m". */
readonly measure?: (node: ElementSceneNode, preferences: UnitPreferences) => string | null

// editor/plan/overlay-entities.ts, added to OverlaySource
readonly editors: ElementEditorRegistry
```

**RED:**

- in `overlay-entities.test.ts`: `sourceOf` (29) gains `editors`, the built-in entries
  unless a case overrides it. New cases, each with a test registry: 'reads the measure the
  entry of a kind gives after the label', 'reads the label alone for a kind whose entry
  gives no measure', and 'reads the label alone for a kind with no entry'
- in the four entry test files, the eight cases of `overlay-label.test.ts` at 104 to 147,
  each on the entry of its kind: the wall by its length in both unit systems, the room by
  its area with the clause for one and for several interior voids, the opening by its
  width, the dimension by its length in both unit systems
- rewritten in `wall-drawing-output.test.tsx`: the case 'anchors a $shape wall midway and
  reads its length' (202) reads the length through the `measure` of the wall entry, which
  it takes from `BUILTIN_ELEMENT_EDITORS.editor(WALL_KIND_ID)`, in place of `measureClause`
  (207). The import at line 25 goes. The case fails until the wall entry has the field.

The ninth case of `overlay-label.test.ts`, the `it.each` at 156 (no clause for a roof, a
stack, a porch, a stair, a piece of furniture, or an underlay), does not move.
`overlay-entities.test.ts:149` already reads the same six kinds by their labels alone, and
the new case 'reads the label alone for a kind with no entry' holds the rule.

The cases of `overlay-entities.test.ts` at 122, 130, 136, and 149 take the built-in entries
through `sourceOf` and stay green.

**GREEN:** `overlayEntities` (`overlay-entities.ts:29`) reads
`editors.editor(kind.id)?.measure?.(node, preferences)`. `useOverlayEntities` passes
`useElementEditors()`. `overlay-entities.ts` is on the list of shared files and imports only
the entry type.

**Commits:** `test: specify the measure clause as a field of the editor entry`,
`feat: read the measure of a proxy from the editor entry of its kind`, `refactor: ...` or the
empty marker.

### Cycle 15: the anchor of a proxy

**Files:**

- Test: `editor/plan/overlay-entities.test.ts`, the four `<kind>-editor.test.ts` files,
  `editor/plan/overlay-anchor.test.ts` (deleted; its four cases move),
  `editor/plan/wall-drawing-output.test.tsx`.
- Source: `editor/elements/element-editor.ts`, the four `<kind>-editor.ts` files,
  `editor/plan/overlay-entities.ts`, `editor/plan/overlay-anchor.ts`.

**Interfaces produced:**

```ts
// editor/elements/element-editor.ts, added to ElementEditor
/** Where the proxy of the node sits. Without it, the center of the node's bounds. */
readonly anchor?: (node: ElementSceneNode) => Point
```

**RED:**

- in `overlay-entities.test.ts`: 'anchors a proxy where the entry of its kind says' and
  'anchors a proxy of a kind with no entry at the center of its bounds'
- in the entry test files, the four cases of `overlay-anchor.test.ts` (69 to 81): the wall
  at the midpoint of its endpoints, the opening at its center, the dimension at the midpoint
  of its offset line, the room at the centroid of its polygon
- rewritten in `overlay-entities.test.ts`: 'keeps the anchors of a wall, a room, an opening,
  and a dimension' (189) compares each anchor with the `anchor` of the built-in entry of the
  kind, in place of `ownAnchor` (192 to 195). The import at line 15 goes. The case fails
  until the four entries have the field.
- rewritten in `wall-drawing-output.test.tsx`: the case at 202 reads the anchor through the
  `anchor` of the wall entry, in place of `ownAnchor` (206). The import at line 24 goes.

The cases at `overlay-entities.test.ts:198` and 211 stay green.

**GREEN:** `MeasuredSceneNode` (13), `MEASURED_KINDS` (19), `isMeasuredSceneNode` (22), and
`ownAnchor` (27) leave `overlay-anchor.ts`. What is left is the fallback, the center of
`kind.bounds(node)`. If the file is then one short function, fold it into
`overlay-entities.ts` in the `refactor:` commit.

**Commits:** `test: specify the proxy anchor as a field of the editor entry`,
`feat: read the anchor of a proxy from the editor entry of its kind`, `refactor: ...` or the
empty marker.

### Cycle 16: the move ghost

**Files:**

- Test: `editor/plan/move-ghost.test.ts`, `editor/elements/wall/wall-editor.test.ts`,
  `editor/elements/dimension/dimension-editor.test.ts`,
  `editor/plan/selection-entities.test.ts` (the three cases at 130, 137, and 141 move),
  `editor/plan/selection-move-rules.test.ts`, `editor/plan/wall-editing-geometry.test.ts`,
  `editor/plan/selection-move-test-support.ts`,
  `editor/elements/element-editor-test-support.tsx`,
  `tests/architecture/selection-knows-no-kind.test.ts`.
- Source: `editor/elements/element-editor.ts`, `editor/elements/wall/wall-editor.ts`,
  `editor/elements/dimension/dimension-editor.ts`, `editor/plan/move-ghost.ts`,
  `editor/plan/selection-entities.ts`, `editor/plan/selection-move-rules.ts`,
  `editor/plan/use-selection-move.ts`.

**Interfaces produced:**

```ts
// editor/elements/element-editor.ts, added to ElementEditor
/** What a drag draws for the node. Without it, the box of the bounds of a node that can move. */
readonly moveGhost?: (node: ElementSceneNode) => readonly PreviewSegment[]

// editor/plan/move-ghost.ts, added to MoveGhostScene
readonly editors: ElementEditorRegistry

// editor/elements/element-editor-test-support.tsx
/** The segments the built-in entries give for the nodes, in the order given. */
export function builtinMoveGhostOf(...nodes: ElementSceneNode[]): readonly PreviewSegment[]
```

**RED:**

- in `move-ghost.test.ts`: `sceneOf` (98) gains a fourth parameter `editors`, the built-in
  entries by default. New cases: 'draws what the entry of a kind gives for a selected node,
  in place of its box' (a test entry on the fake kind that the cases at 231 and 239 use) and
  'gives a hidden selected dimension no segment'
- rewritten in `move-ghost.test.ts`: the cases at 129 and 139 compare with
  `builtinMoveGhostOf(wall, dimension)` and `builtinMoveGhostOf(wall)`, in place of
  `selectionGhostSegments` (135, 145). The import at line 18 goes. They fail until the wall
  and dimension entries have the field.
- rewritten in `selection-move-rules.test.ts`: `grabSceneOf` (77) gains
  `editors: BUILTIN_ELEMENT_EDITORS`, and the cases at 129 and 145 compare with
  `builtinMoveGhostOf`, in place of `selectionGhostSegments` (132, 151). The import at line
  10 goes.
- rewritten in `wall-editing-geometry.test.ts`: the case 'runs from the start of a $shape
  wall to its end' (136) reads `builtinMoveGhostOf(wall)`, in place of
  `selectionGhostSegments` (141). The import at line 22 goes. The file has no line more or
  less.
- in the wall and dimension entry tests: the world segment of the wall and the world segment
  of the dimension (the case at `selection-entities.test.ts:130`, split by kind)
- moved to `move-ghost.test.ts`, reading `moveGhostSegments`: the cases at
  `selection-entities.test.ts:137` (no segment for a selected room or a key that is not in
  the graph) and 141 (nothing for an empty selection). They pass when they land, as moved
  cases do.
- in `selection-knows-no-kind.test.ts`: `SHARED_FILES` gains `editor/plan/move-ghost.ts`, and
  the case '%s holds no kind id and no node prefix' also refuses a name that matches
  `/\b\w+_KIND_ID\b/`. No file on the list holds such a name today, and `move-ghost.ts` holds
  two (`DRAWN_AS_SEGMENTS`, line 20), so the new entry fails.

Two rules need no new case. A kind that can move and has no entry ghost gets the box of its
bounds (`move-ghost.test.ts:231`), and the same kind without `translate` gets nothing (239).
Both cases pass today and stay.

The cases at `move-ghost.test.ts:151`, 179, 185, 193, 231, and 239 take the built-in entries
through `sceneOf` and stay green. The rewritten cases at 129 and 139 still hold the order:
the registry lists the wall and the dimension before every kind that moves as a box, so the
first segment, which anchors the snap (ADR-0136), is the same.

**GREEN:** `moveGhostSegments` (`move-ghost.ts:50`) walks the kinds in registry order and,
for each selected drawn node, takes `editors.editor(kind.id)?.moveGhost?.(node)`, else the
box when the kind has `translate`. `DRAWN_AS_SEGMENTS`, `movesAsBox`, and the call of
`selectionGhostSegments` go. `selectionGhostSegments` and `wallSegment` leave
`selection-entities.ts` (45, 39); the wall segment goes to the wall entry and the dimension
segment to the dimension entry. `useSelectionMove` (`use-selection-move.ts`) reads
`useElementEditors()` into its handle, and `beginDrag` passes it in the scene it gives
`selectionGrabGhost`. `plan-view.tsx` is not touched.

**Commits:** `test: specify the move ghost as a field of the editor entry`,
`feat: draw the move ghost from the editor entry of each kind`, `refactor: ...` or the empty
marker.

### The journeys of pull request 2

None. The existing journeys of the drag and of the proxy list must pass unchanged.

### Records for pull request 2 (a `docs:` commit)

- A dated note on ADR-0264: the three fields are built, and what differs from the record.
- A dated note on ADR-0263 "Known limits and follow-ups": the ghost names no kind.
- Decision 15 of the selection plan and decision 14 of the slice 7 plan: a dated line that
  each is done. Decision 20 of the slice 7 plan: a dated line with the correction of
  decision 9 here and the numbers of issues 2 and 3 of pull request 1.
- A comment on #686: the ghost is now the `moveGhost` field, which goes when live drag
  feedback replaces the ghost.

### Built notes

Built on `feat/plan-reads-measure-anchor-ghost-from-entries`, cycles 14 to 16, with the records
in ADR-0264. The owner items are still open, so the build follows each default.

**As planned.** The three fields have the behavior written above, the interfaces of cycle 16
(`MoveGhostScene.editors`, `builtinMoveGhostOf`) are as written, and the journeys needed no
change. `overlay-label.ts`, `overlay-anchor.ts`, `DRAWN_AS_SEGMENTS`, `selectionGhostSegments`,
and `wallSegment` are deleted.

**What differs, and why.**

- `ElementEditor` takes the node of its kind as a type parameter, and `measure`, `anchor`, and
  `moveGhost` use method syntax, not the property syntax of the interfaces above. This removed a
  cast from each of the four entries and left the registry as it was (a refactor of cycle 14).
- `overlay-anchor.ts` is deleted outright. The fallback is a private `boundsCenter` in
  `overlay-entities.ts` (the fold the plan allowed), and `midpoint` is now exported from the
  `core` barrel for the overlay and the entries.
- The overlay looks up the entry once for each kind, ahead of the node loop.
- `MoveGhostScene` reads only `elements` of the graph, the same narrowing `PlanSelectables`
  has. `useSelectionMove` reads `useElementEditors()`, and `selection-move-rules.ts` changed one
  comment.
- One test file and one test case beyond the plan: `use-overlay-entities.test.tsx` and a custom-registry case in
  `use-selection-move-drag.test.ts`, each pinning the line that reads the registry.
- The architecture test also refuses a `*_KIND_ID` name in the shared files, as planned, and
  `move-ghost.ts` is on the list.
- The issues of pull request 1 are #1370 (the field components), #1371
  (`selection-key-actions.ts`), and #1372 (`selection-move-rules.ts`).

## Pull request 3: the chimney and roof inspectors

### Cycle 17: a broken rule throws its own error class

**Files:**

- Test: `core/model/require-rule.test.ts` (new),
  `core/commands/handlers/chimney-commands.test.ts`.
- Source: `core/model/require-rule.ts`, `core/commands/handlers/chimney-commands.ts`,
  `core/index.ts`.

**Interfaces produced:**

```ts
// core/model/require-rule.ts
/**
 * A rule of the document that a change would break. A field shows the message to the user,
 * so every message given to `requireRule` is a full sentence for the user.
 */
export class RuleError extends Error {}
```

**RED:**

- 'throws a RuleError with the message when the rule does not hold'
- 'throws nothing when the rule holds'
- 'throws a RuleError from checkNumber for a value that is not finite or not within the rule'
- in `chimney-commands.test.ts`: 'refuses a width of zero with a RuleError', 'refuses a
  negative height above the roof with a RuleError', and 'refuses a base floor that does not
  exist with an error that is no RuleError'

**GREEN:** `requireRule` throws `RuleError`. `assertValidChimney`
(`core/commands/handlers/chimney-commands.ts:71`) states its two value rules through
`requireRule` with the same messages: the width and the depth above zero, and the height
above the roof not negative. Its check for a missing base floor, whose message carries the
floor id, and its check for finite measures stay plain `Error`s. Neither message is a
sentence for a user, and no field can cause them. `RuleError` is exported from
`core/index.ts`. The class has a `name` field set in the body and no parameter properties.
The comment on the class says that a field shows the message to the user.

**Commits:** `test: specify an error class for a broken document rule`,
`feat: throw a rule error when a change breaks a document rule`, `refactor: ...` or the empty
marker.

### Cycle 18: the length field shows the rule's sentence

**Files:**

- Test: `editor/plan/length-rejection-message.test.ts`.
- Source: `editor/plan/length-rejection-message.ts`.

**RED:**

- 'gives the message of a rule the document refused'
- 'still gives the general sentence for a cause that is no rule and no length error'

The dispatcher wraps a failed handler in
`new Error('Command "<type>" failed and was rolled back', { cause })`
(`core/commands/dispatcher.ts:93-100`), so the function reads `err.cause`, as it does for
`InvalidLengthError` today.

**Commits:** `test: specify the rule message at a refused length`,
`feat: show the sentence of a refused rule at the length field`, `refactor: ...` or the empty
marker.

### Cycle 19: the stack's width, depth, angle, and height above the roof

**Files:**

- Test: `editor/elements/chimney/chimney-inspector.test.tsx` (new),
  `editor/elements/chimney/chimney-inspector.stories.tsx` (new: default, rotated),
  `editor/elements/builtin-editors.test.ts`,
  `tests/architecture/element-registrations.test.ts` (`chimney` leaves the waiting list).
- Source: `editor/elements/chimney/chimney-inspector.tsx` (new),
  `editor/elements/chimney/chimney-editor.ts` (new), `editor/elements/builtin-editors.ts`.

**RED:**

- 'shows "Width", "Depth", "Angle (deg)", and "Height above roof" with the values of the
  stack'
- 'dispatches one change with the width only when the width is committed' (and the same for
  the depth, the angle, and the height above the roof, as one `it.each`)
- 'shows the rule's sentence at the width field for a width of 0 and leaves the stack as it
  was'
- 'accepts a height above the roof of 0'
- 'undoes a committed width in one step'
- 'shows nothing when the project holds no stack with the id'
- 'holds the chimney editor'

**GREEN:** the section reads the stored `Chimney` of `project.chimneys` by the element id.
The three lengths are `LengthField`s (`editor/plan/length-field.tsx`), and the angle is the
`AngleField` (`editor/plan/angle-field.tsx`). Each commit is one
`setChimney(id, { <field>: value })` (`core/index.ts:250`). The title is the label, from
cycle 12. If `LengthField` refuses 0 before it dispatches, the height field needs the bound
the furniture "Elevation" field uses; read `editor/plan/furniture-inspector.tsx` first.

**Commits:** `test: specify the measure fields of the chimney inspector`,
`feat: add the chimney inspector with its measure fields`, `refactor: ...` or the empty
marker.

### Cycle 20: the base floor of the stack

**Files:**

- Test: `editor/elements/chimney/chimney-inspector.test.tsx`,
  `editor/elements/chimney/chimney-inspector.stories.tsx` (adds: upper-floor base).
- Source: `editor/elements/chimney/chimney-inspector.tsx`.

**RED:**

- 'lists the floors by name under "Base floor", with the base floor of the stack chosen'
- 'dispatches one change with the base floor only when another floor is chosen'
- 'dispatches nothing when the chosen floor is chosen again'

**GREEN:** a native `<select>` inside the design system's `Field`, as
`editor/plan/opening-inspector.tsx` has. The design system exports no select component.

**Commits:** `test: specify the base floor field of the chimney inspector`,
`feat: choose the base floor of a stack in the inspector`, `refactor: ...` or the empty
marker.

### Cycle 21: the notice for a stack with no roof over it

**Files:**

- Test: `editor/elements/chimney/chimney-inspector.test.tsx`,
  `editor/elements/chimney/chimney-inspector.stories.tsx` (adds: no roof over it).
- Source: `editor/elements/chimney/chimney-inspector.tsx`.

**RED:**

- 'shows "A chimney with no roof over it" with a status role when a node of the stack has no
  roof over it'
- 'shows no notice for a stack under a roof'
- 'leaves every field editable while the notice shows'

**GREEN:** the notice reads `roofOver` of the `nodes` prop
(`core/scene/chimney-scene-node.ts`). This is cycle 22 of the chimney plan.

**Commits:** `test: specify the notice for a stack with no roof over it`,
`feat: tell the user when a stack has no roof over it`, `refactor: ...` or the empty marker.

### Cycle 22: the pitch as text

**Files:**

- Test: `editor/elements/pitch-entry.test.ts` (new).
- Source: `editor/elements/pitch-entry.ts` (new).

**Interfaces produced:**

```ts
// editor/elements/pitch-entry.ts
/** The stored rise over run as the text of the field: a rise in 12, or degrees. */
export function formatPitch(pitch: number, units: UnitSystem): string
/** The rise over run for the typed text, or null when it is no number or out of range. */
export function parsePitch(text: string, units: UnitSystem): number | null
/** The unit after the field: "in 12" or "deg". */
export function pitchUnitLabel(units: UnitSystem): string
/** The sentence for a refused entry, with the range in the unit shown. */
export function pitchRangeMessage(units: UnitSystem): string
```

The upper bound is `MAXIMUM_ROOF_PITCH` (`core/index.ts:1139`).

**RED:**

- 'reads a pitch of 0.5 as 6 in an imperial project'
- 'reads a pitch of 0.5 as 26.6 in a metric project'
- 'drops trailing zeros and keeps at most two decimals of a rise'
- 'parses a rise of 6 as 0.5 and 45 degrees as 1'
- 'gives null for text that is no number, for 0, for a negative value, and for a value above
  the maximum pitch'
- 'names the range in the unit of the project'

**Commits:** `test: specify the pitch as a rise in 12 or as degrees`,
`feat: format and parse a roof pitch in the units of the project`, `refactor: ...` or the
empty marker.

### Cycle 23: the form buttons of the roof

**Files:**

- Test: `editor/elements/roof/roof-inspector.test.tsx` (new),
  `editor/elements/roof/roof-inspector.stories.tsx` (new: hip, gable),
  `editor/elements/builtin-editors.test.ts`,
  `tests/architecture/element-registrations.test.ts` (`roof` leaves the waiting list).
- Source: `editor/elements/roof/roof-inspector.tsx` (new),
  `editor/elements/roof/roof-editor.ts` (new), `editor/elements/builtin-editors.ts`.

**RED:**

- 'offers the forms the outline can take as buttons, in the order hip, gable, shed'
- 'shows the form the edges read as, as the pressed button'
- 'presses no button and says "Mixed" for edges that read as no form'
- 'offers no form that the outline cannot take with its abutting edges'
- 'sets the edge kinds of the chosen form with one command'
- 'dispatches nothing when the pressed form is chosen again'
- 'shows nothing when the floor of the node holds no roof with the id'
- 'holds the roof editor'

**GREEN:** the section reads the stored `Roof` from `roofs` of the floor of its node; the
scene node carries no pitch and no outline. The buttons come from `roofFormsFor(outline)`,
the pressed one from `roofFormOf(outline)`, and a press dispatches
`setRoofEdgeKinds(floorId, roofId, edgeKindsForForm(outline, form))` (`core/index.ts:268`,
1204 to 1207). The buttons are design system `Button`s with `aria-pressed` in a group
labeled "Form".

**Commits:** `test: specify the form buttons of the roof inspector`,
`feat: add the roof inspector with its form buttons`, `refactor: ...` or the empty marker.

### Cycle 24: "Turn ridge"

**Files:**

- Test: `editor/elements/roof/roof-inspector.test.tsx`.
- Source: `editor/elements/roof/roof-inspector.tsx`.

**RED:**

- 'swaps the eaves and the gables of a gable roof with one command'
- 'moves the eave of a shed roof to the next free edge'
- 'offers "Turn ridge" disabled for a roof the turn leaves unchanged'
- 'undoes a turn in one step'

**GREEN:** the button dispatches `setRoofEdgeKinds` with `edgeKindsWithRidgeTurned(outline)`
(`core/roof/roof-form.ts:189`). It is disabled when that result equals the kinds of today.

**Commits:** `test: specify the ridge turn of the roof inspector`,
`feat: turn the ridge of a roof from the inspector`, `refactor: ...` or the empty marker.

### Cycle 25: the pitch field

**Files:**

- Test: `editor/elements/pitch-field.test.tsx` (new),
  `editor/elements/pitch-field.stories.tsx` (new: imperial, metric, refused),
  `editor/elements/roof/roof-inspector.test.tsx`.
- Source: `editor/elements/pitch-field.tsx` (new), `editor/elements/roof/roof-inspector.tsx`.

**Interfaces produced:**

```ts
// editor/elements/pitch-field.tsx
export interface PitchFieldProps {
  inputId: string
  label: string
  /** Rise over run. */
  pitch: number
  units: UnitSystem
  onCommitPitch: (pitch: number) => void
}
export function PitchField(props: PitchFieldProps): JSX.Element
```

**RED:**

- in `pitch-field.test.tsx`: 'shows the pitch as a rise with "in 12" in an imperial
  project', 'shows the pitch in degrees in a metric project', 'commits the parsed pitch on
  Enter and on blur', 'commits nothing when the text was not edited', 'shows the range
  sentence and commits nothing for a value out of range', and 'shows the new value after the
  pitch changes from outside, when no edit is pending'
- in `roof-inspector.test.tsx`: 'dispatches the stored parameters with the new pitch only
  changed' and 'undoes two pitch commits in a row in one step'. The second case rests on
  `setRoofParameters` merging by floor id and roof id alone
  (`core/commands/handlers/roof-commands.ts:98`). It says so in a comment, so that a later
  change of the merge key explains the failure.

**GREEN:** the field follows the entry rules of `LengthField`
(`editor/plan/length-field.tsx`, `useEntryText`): the text follows the value unless an edit
is pending. The roof section dispatches
`setRoofParameters(floorId, roofId, { ...stored, pitch })` (`core/index.ts:270`).

**Commits:** `test: specify the pitch field`, `feat: edit the pitch of a roof in the inspector`,
`refactor: ...` or the empty marker.

### Cycle 26: the overhang and the rake overhang

**Files:**

- Test: `editor/elements/roof/roof-inspector.test.tsx`.
- Source: `editor/elements/roof/roof-inspector.tsx`.

**RED:**

- 'shows "Overhang" and "Rake overhang" with the values of the roof'
- 'dispatches the stored parameters with the overhang only changed' (and the same for the
  rake overhang)
- 'shows the rule's sentence at the field for an overhang above the maximum and leaves the
  roof as it was'

**GREEN:** two `LengthField`s. The refused value shows "The overhang must be between 0 and
2000 mm" through cycle 18.

**Commits:** `test: specify the overhang fields of the roof inspector`,
`feat: edit the overhangs of a roof in the inspector`, `refactor: ...` or the empty marker.

### Cycle 27: the plate height, "Use wall height", and the low plate notice

**Files:**

- Test: `editor/elements/roof/roof-inspector.test.tsx`,
  `editor/elements/roof/roof-inspector.stories.tsx` (adds: plate below the wall height).
- Source: `editor/elements/roof/roof-inspector.tsx`. If the file passes 300 lines, the plate
  height part goes to `editor/elements/roof/roof-plate-height.tsx` with its own story file.

**RED:**

- 'shows the wall height of the floor in "Plate height" for a roof with no stored plate
  height'
- 'dispatches the stored parameters with the plate height when a height is committed'
- 'dispatches the parameters with no plate height key when "Use wall height" is pressed'
- 'offers "Use wall height" disabled for a roof with no stored plate height'
- 'shows a notice with a status role when the plate height is below the wall height of the
  floor'
- 'shows no notice for a plate at or above the wall height'

**GREEN:** the wall height is `defaultCeilingHeight` of the floor (`core/model/types.ts:182`),
the value `core/roof/roof-body.ts:29` falls back to. The notice text: "The plate height is
below the wall height, so the walls show through the roof." It blocks no edit (roof spec
7.2 and 12.4).

**Commits:** `test: specify the plate height of the roof inspector`,
`feat: edit the plate height of a roof in the inspector`, `refactor: ...` or the empty
marker.

### The journeys of pull request 3

`test(e2e): edit a stack and a roof in the inspector`, in
`e2e/tests/journeys/edit-a-roof-and-a-chimney-in-the-inspector.spec.ts`. It plants the
project as `e2e/tests/journeys/select-a-roof-and-a-chimney-in-the-plan.spec.ts` does
(`plantProjectWithRoofAndChimney`, `src/e2e-storage-hook.ts:245`), and it skips the same
browser for the same reason.

1. Select the stack through its proxy "Chimney 1". The heading "Chimney 1" shows. Commit a
   new width. The field shows it. Undo. The field shows the first width.
2. Select the roof through its proxy "Roof 1". Press "Gable". The button is pressed. Commit a
   new pitch in the unit the field shows. Undo twice. "Hip" is pressed again.

`e2e/journey-coverage.json` gains a capability entry where `pnpm integration:audit` asks for
one, in the form of the entries there, and the audit exits 0.

### Records for pull request 3 (a `docs:` commit)

- A dated note on ADR-0264: the roof and chimney entries exist; `porch` is the last kind on
  the waiting list.
- `docs/plans/2026-12-05-chimney-stacks-across-floors.md`: cycles 14 and 22 marked as built
  here, with the pull request number.
- `docs/specs/2026-12-04-roofs-and-porches.md` section 12.1: a dated note that the refit
  notice and the edge kind field are open, with their issue numbers. The spec text itself
  does not change.
- `docs/plans/2026-12-11-porch-views.md` line 173: the gate is open; cycle 19 uses
  `PitchField` and the rule message of cycle 18.
- Issues, each with milestone `1.0` unless the owner says it blocks the beta:
  1. The refit notice and "Refit to walls" in the roof inspector (roof spec 7.1): a core
     function that finds the edges off their wall and one that gives the refitted outline.
  2. The kind of the selected edge in the roof inspector (roof spec 12.1), after edge
     selection (#1034).
  3. Two roof parameter edits of different fields merge into one undo step, since
     `setRoofParameters` merges by roof only. The same holds for the porch parameters.
  4. Rule sentences name millimeters ("between 0 and 2000 mm") in an imperial project.
- `pnpm knowledge:index` exits 0.

### Built notes

- Built in pull request #1596.
- The planned issues were filed: #1591 (refit notice), #1592 (edge kind), #1593 (parameter edits
  merge), and #1594 (rule sentences in millimeters).
- Follow-ups: #1383, #1589, #1590, and #1595.

## Review focus

**No kind in the shell.** `editor/shell/inspector.tsx` holds no kind id, no node prefix, and
no import of a file of one kind. Only `editor/elements/builtin-editors.ts` imports the
entries. `tests/architecture/selection-knows-no-kind.test.ts` checks the shell, the registry
files, and `move-ghost.ts`.

**A branch leaves in the commit that adds its entry.** After each of the cycles 6 to 11,
`inspector.tsx` holds neither the branch nor its helpers, and the lint caps match the
measured values. The one helper that stays is `singleSelectedFurnitureOnAnyFloor`, which the
title needs until cycle 12. A commit that leaves both the entry and the branch alive is a
must-fix.

**The pins are broken by hand.** Cycles 4 and 13 have no `feat:` commit. The review of each
names the line the reviewer broke for every pinned case.

**Nothing changes for the six kinds.** The remount keys are the ones of today: the wall by
its thickness, the room by its name and by its ceiling height, the opening by its five
values, the furniture by `furnitureInspectorKey`, the stair by its rotation. A key that
changes drops keyboard focus in the middle of an edit.

**Moved test cases keep their bodies.** The `PeriodTags` cases, the eight measure cases, the
four anchor cases, and the ghost cases move between files in `test:` commits. Their
assertions do not change, apart from the call that reaches the subject.

**A deleted export has no caller.** Cycles 14 to 16 delete `measureClause`, `ownAnchor`, and
`selectionGhostSegments`. The `test:` commit of each cycle changes every test that calls the
name: `wall-drawing-output.test.tsx`, `overlay-entities.test.ts`, `move-ghost.test.ts`,
`selection-move-rules.test.ts`, and `wall-editing-geometry.test.ts`. A search for the name
after the GREEN finds nothing.

**One command per commit of a field.** Each chimney field sends one `setChimney` with that
field only. Each roof field sends one `setRoofParameters` with the stored set and one value
changed. No field dispatches on a blur with unedited text.

**The story gate.** Every new component file has its story file, and
`scripts/story-coverage/uncovered-components.ts` has no new entry.

## Risks

1. **An import cycle between `editor/plan/` and `editor/elements/`.** From pull request 2 on,
   `editor/plan/use-overlay-entities.ts` and `use-selection-move.ts` import the context, the
   context imports the built-in list for its default, and the entries import field
   components from `editor/plan/`. `tests/architecture/import-cycles.test.ts` fails on a
   cycle of value imports. If one appears, the context default becomes an empty registry,
   `ShellProviders` (`editor/shell/shell-providers.tsx`) mounts `ElementEditorsProvider` with
   the built-in list, and the test supports mount it too.
2. **The lint exception test forces an edit in every shrinking commit.** A lane that forgets
   the `max` values in `eslint.config.js` fails `pnpm test`, not `pnpm lint`. Run the
   architecture tests after each GREEN.
3. **The title changes baselines and locators.** The `WallSelected` story baseline changes,
   and four journey locators change. A journey that reads the heading and was not found by
   the search for `'Furniture'` fails on CI only; run the whole `e2e/tests` tree before the
   pull request.
4. **The labels are computed for the whole building on a graph change.** The proxy list
   already does this once. The shared hook of cycle 12 keeps it to one memo per reader. If
   the performance baseline of the plan draw moves, lift the labels into one provider.
5. **A hidden dimension and the snap anchor.** With decision 8, a drag of a wall and a
   hidden dimension keeps the wall segment first, so the anchor is the same. A drag of a
   hidden dimension alone cannot start, since a hidden node cannot be pressed.
6. **Tests that expect a plain `Error` from a rule.** `RuleError` extends `Error`, so
   `toThrow('message')` holds. A test that compares the constructor would fail in cycle 17;
   the `test:` commit of that cycle fixes any such case.
7. **A rule sentence that was not written for the user.** Every `requireRule` message can now
   reach a field. Those a field can trigger were read for this plan and are sentences.
   `requireRule` also guards `core/commands/handlers/element-commands.ts:118` ("Translation
   delta must be finite") and `core/geometry/convex-loop-rules.ts:53`, and no field
   dispatches those commands today. The comment on `RuleError` tells a later caller that
   the message is shown. One that reads as an internal text is fixed in core when it is
   found.
8. **The node on the active floor.** Decision 3 changes which wall, room, dimension, or piece
   the inspector edits when two floors hold one id. The tests of cycles 6, 7, 9, and 10
   state the rule. If the lane finds that such ids cannot repeat, the case is dropped and
   the built notes say so.
9. **The porch lane rebases on this.** Its cycles 19 to 21 name
   `editor/elements/porch/porch-editor.ts` and "the editor's entry list", which is
   `editor/elements/builtin-editors.ts`. Its `test:` commit takes `porch` off the waiting
   list.
10. **The entry stories and the shell stylesheet.** The sections use classes of
    `editor/shell/inspector.css`. A story of an entry that does not load it draws without
    its layout. Each `<kind>-inspector.tsx` that uses such a class imports the stylesheet.

## Not in this plan

- The tool entries and the `tool?` field of `ElementEditor` (slice 9).
- `planIsEmpty` (`editor/shell/inspector.tsx:301`) and `hiddenPlanNodeIds`
  (`editor/plan/hidden-plan-nodes.ts`) read named arrays of the scene graph. They go with
  slice 10.
- The clipboard kinds of `editor/plan/selection-key-actions.ts` (slice 13) and the underlay
  press of `editor/plan/selection-move-rules.ts` (slice 9). Issues 2 and 3 of pull request 1
  track them.
- The transform panel (`TransformPanel`, `editor/shell/inspector.tsx:428`). It names no kind
  and stays in the shell.
- The porch inspector (porch plan, pull request 4).
- An inspector for the underlay. Its controls are outside the inspector.
- The refit notice, "Refit to walls", and the kind of the selected edge (issues 1 and 2 of
  pull request 3).
- An inspector for a selection of several elements.
- The move of the field components out of `editor/plan/` (issue 1 of pull request 1).

## Open conflicts

1. **The size.** The series outline guessed about 5 cycles for slice 8. This plan has 27 in
   three pull requests. The six branches of the inspector are a cycle each, and the roof and
   chimney sections, which the outline counts as one visible result, are eleven.
2. **The spec text of section 5.7.** It shows `tool?` on the entry and says the plan for
   slice 9 gives the tool its shape. This plan builds the entry without the field and adds
   three fields the spec does not show. ADR-0264 and the amended section settle it in the
   records commit of pull request 1.
3. **Decision 20 of the slice 7 plan.** It sends two files to this slice. Decision 9 here
   sends them on to slices 9 and 13, with the reason. The owner confirms or overrules it in
   owner item 6. ADR-0264 records it, and issues 2 and 3 of pull request 1 track the files.
4. **The chimney plan says "nothing is dispatched" for a width of 0.** With cycle 18 the
   command may be dispatched, refused by the rule, and rolled back, and the field shows the
   rule's sentence. The document is unchanged in both readings, and cycle 19 asserts that,
   not the absence of a dispatch.
