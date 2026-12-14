# Remove and move any element through two shared commands: implementation plan

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle that has a
> `feat:` or `fix:` commit ends with a `refactor:` commit, empty when the review finds nothing.
> Cycles 13 to 16 pin behavior that exists and move it; "Global constraints" gives their commit
> rule.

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
4. **Pull request 2 closes all of issue #1355** (owner decision of 2026-12-13). The logic of
   `editor/plan/use-plan-hover.ts`, `editor/plan/use-selection-move.ts`, and
   `editor/plan/use-selection-keyboard.ts` gets unit tests, and the three entries leave
   `coverage.exclude` in `vite.config.ts`. This comes before any cycle that changes one of the
   three files. After it, every cycle that changes one of them has a unit test as its RED, and
   an end-to-end spec alone is not enough. Cycles 13 to 16.
5. **A mesh that belongs to no element gets no 3D proxy** (owner decision of 2026-12-13).
   Today a junction fill gives the 3D view a proxy whose label is the raw text `floor:<id>`.
   Cycle 25.
6. **One wall has one number in both views, from the building graph** (owner decision of
   2026-12-13). Today the plan proxy of a wall on the upper floor of a two-floor project says
   "Wall 5" and its 3D proxy says "Wall 1". Cycle 24.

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
| Nothing: the plan hover, the selection keys, and the selection drag gain unit tests        | 13 to 16   |
| Delete removes a stair, an underlay, a chimney stack, a roof, and a porch                  | 17         |
| A delete of walls, furniture, and anything else together is one undo step                  | 17         |
| Delete on a selection of rooms only is not offered (the command is disabled)               | 17         |
| Cut removes what it copied and leaves the rest of the selection in the document            | 18         |
| Cut on a lone opening removes nothing, since the clipboard cannot hold it without its wall | 18         |
| The arrow keys move furniture, stairs, underlays, stacks, roofs, and porches               | 19         |
| The arrow keys on a lone opening no longer leave an empty undo step                        | 19         |
| A drag of a mixed selection moves every element in it that can move, in one undo step      | 20         |
| The drag shows a box for each moving element that is not a wall or a dimension             | 21         |
| A selected stack, roof, or porch can be dragged                                            | 22         |
| An element selected in the 3D view on another floor is deleted or moved where it is stored | 17, 19, 20 |
| A real change of the active floor clears the selection                                     | 17, 19, 20 |
| Nothing: the two older floor commands go                                                   | 23         |
| A wall has the same number in the plan list and in the 3D list, on every floor             | 24         |
| The 3D list holds no entry named `floor:<id>`                                              | 25         |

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
  lands as a `test:` commit. `docs:`, `build:`, and `test(e2e):` commits are exempt from the
  sequence. `src/e2e-storage-hook.ts` is not a test asset.
- A pinning cycle (13, 14, and 15) states behavior that the code already has. Its `test:`
  commit passes when it lands, and no `feat:` or `fix:` commit follows it. A move of code that
  the pins protect is a `refactor:` commit, and it changes no test file. `pnpm rgb:audit`
  allows both: a `test:` commit with no `feat:` after it waits for the next one, and a
  `refactor:` commit with no open `feat:` breaks no rule. Because a pin cannot fail first, the
  reviewer breaks each pinned line by hand, sees the pin fail, and restores the line. Nothing
  of that is committed.
- From cycle 16 on, the three hook files and the two files cut from them count toward
  coverage. `pnpm green:proof` then checks, for every `feat:` or `fix:` commit that touches
  one of them, that the unit tests of its `test:` commit run every line it adds. An
  end-to-end spec does not count for that check.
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
   cycles 17 to 22 no editor code dispatches the older two. Options: (a) remove them in cycle
   23; (b) keep them registered. Choice: (a). A registered command with no caller is a second writer nobody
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
    Done, 2026-12-14: the wall and dimension entries carry the optional `moveGhost` field, the
    file reads it for each kind, and `DRAWN_AS_SEGMENTS` is deleted (ADR-0264).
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
18. **Pin through the hook, then move the logic.** Issue #1355 asks for unit tests of logic
    that already ships. Options: (a) move the logic into functions first and test the
    functions; (b) state the behavior through the hook first, then move the logic as a
    `refactor:` step that changes no test. Choice: (b). With (a) nothing holds the behavior
    while the code moves. The three hooks already run under jsdom with a canvas stand-in (an
    element with a fixed `getBoundingClientRect`), since none of them draws. The pins stay at
    the hook, which is the surface that exists before the move. A case written after the move
    calls the function.
19. **The plan hover is pinned and not moved.** Its rule for what to name is already the pure
    `hoverTarget` in `editor/plan/hover-target.ts`, with its own tests. What is left in the
    hook is one condition and three state writes, and a function for them would add a file and
    no test that the hook cannot hold.
20. **The selection keys and the selection drag each lose their logic to a file without
    React.** `editor/plan/selection-key-actions.ts` takes the key handling, and
    `editor/plan/selection-move-rules.ts` takes the press rule and the snap rule. Both name
    kinds (the clipboard kinds, the underlay), so both stay off the list of shared files and
    go with the editor registry (slice 8), as `move-ghost.ts` does.
    Corrected, 2026-12-14: `move-ghost.ts` went to the editor entries in slice 8, but these two
    files did not (decision 9 of the editor entry plan, ADR-0264). The clipboard kinds are a
    field of the kind with copy, paste, and mirror, so `selection-key-actions.ts` goes to slice
    13 (#1371). The underlay press is pointer behavior, so `selection-move-rules.ts` goes to
    the tool entries of slice 9 (#1372).
21. **No coverage threshold is added.** Issue #1355 says that the coverage thresholds pass
    with the three files counted. `vite.config.ts` has no `thresholds` block and CI runs no
    coverage, so there is nothing to pass. The check of cycle 16 is a coverage run that is
    read by a person, and `pnpm green:proof` holds the files from then on. A threshold for
    each file is a separate choice for the owner (see "Open conflicts").
22. **The 3D proxies read the building graph themselves.** Options: (a)
    `useSceneProxies(kinds)` reads `useSceneGraph()`; (b) the caller passes the building graph
    in place of the shown graph. Choice: (a). The one caller is
    `bridge/react/live-scene-view.tsx`, which is not counted toward coverage, so with (b) the
    line that carries the fix has no unit test. With (a) the hook takes no graph and cannot be
    given the wrong one. The positions still come from the engine, which reports the shown
    floor only.
23. **A 3D proxy needs a label.** Options for owner decision 5: (a) `useSceneProxies` builds a
    proxy only for a position whose id has a label in the building graph; (b) the engine
    leaves the floor group out of the screen positions. Choice: (a). A label exists exactly
    for an element, so the rule is the owner's rule in one line, and it also drops the proxy
    of an element that was just removed. With (b) the engine would need to know which tags
    name an element, and pull request 4 of the selection plan changes those tags.

## Dependencies and gates outside this plan

| Gate                                                                                | State             | Affects                |
| ----------------------------------------------------------------------------------- | ----------------- | ---------------------- |
| The ten registered kinds, `testElementKind`, `expectKindToCarry` (#1354 and before) | on `main`         | pull request 1         |
| The selection store of element references (cycle 26 of the selection plan, #1359)   | in review         | pull request 2         |
| `plantProjectWithRoofAndChimney` and the journey of #1359                           | in review         | the journeys           |
| ADR-0263                                                                            | accepted          | pull request 1 starts  |
| Slice 8 (the editor registry, ADR-0264)                                             | request 1 built   | takes over decision 14 |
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
are test assets and ride in the `test:` commits of cycles 11, 12, and 23.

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

| Test file                                                  | Lines today | Cycles         | What happens                                                           |
| ---------------------------------------------------------- | ----------- | -------------- | ---------------------------------------------------------------------- |
| `core/scene/older-kinds.test.ts`                           | 226         | 10             | six calls gain `edit`, about 10 lines                                  |
| `core/scene/roof-kind.test.ts`                             | 268         | 10             | one call gains `edit`; no case is added                                |
| `core/scene/porch-kind.test.ts`                            | 213         | 10             | one call gains `edit`; no case is added                                |
| `core/commands/handlers/element-remove-command.test.ts`    | new         | 11             | the cases of `elements/remove` but the parity cases                    |
| `core/commands/handlers/element-remove-parity.test.ts`     | new         | 11, 23         | the nine parity cases; cycle 23 removes the wall case                  |
| `core/commands/handlers/element-translate-command.test.ts` | new         | 12, 23         | the cases of `elements/translate`; cycle 23 removes the parity case    |
| `core/commands/handlers/element-commands-test-support.ts`  | new         | 11, 12         | the shared document and the dispatcher                                 |
| `editor/plan/use-plan-hover.test.ts`                       | 134         | 13             | gains the five cases of when the hover clears                          |
| `editor/plan/use-selection-keyboard.test.ts`               | 122         | 14             | its helpers and its nudge cases move out; gains the listener cases     |
| `editor/plan/selection-keyboard-test-support.ts`           | new         | 14, 17, 18, 19 | the editor, the mount helpers, the key press, the key context          |
| `editor/plan/use-selection-keyboard-nudge.test.ts`         | new         | 14, 19         | the nudge cases through the hook; cycle 19 adds the registry case      |
| `editor/plan/use-selection-keyboard-clipboard.test.ts`     | new         | 14             | the copy, cut, and paste cases through the hook                        |
| `editor/plan/use-selection-move.test.ts`                   | 226         | 15, 22         | its nodes and press helpers move out; four cases go in cycle 22        |
| `editor/plan/selection-move-test-support.ts`               | new         | 15, 20         | the sample nodes, `pressAmong`, `pressAt`, `mountSelectionMove`        |
| `editor/plan/use-selection-move-drag.test.ts`              | new         | 15, 20         | the move, release, and snap cases; cycle 20 rewrites the release cases |
| `editor/commands/editor-commands.test.ts`                  | 200         | 17             | its Delete cases and its helpers move out                              |
| `editor/commands/delete-selection-command.test.ts`         | new         | 17             | every Delete case                                                      |
| `editor/commands/editor-commands-test-support.ts`          | new         | 17             | `buildContext`, `sofaPiece`, `commandById`                             |
| `editor/plan/selection-key-actions-cut.test.ts`            | new         | 18             | the six cut cases, on the function                                     |
| `editor/plan/selection-key-actions-nudge.test.ts`          | new         | 19             | the nudge cases, on the function                                       |
| `editor/plan/move-drag.test.ts`                            | 126         | 20             | three calls change; one case is added                                  |
| `editor/plan/use-selection-move-commit.test.ts`            | new         | 20             | the release cases of the hook for a mixed selection                    |
| `editor/plan/move-ghost.test.ts`                           | new         | 21             | the ghost cases                                                        |
| `editor/plan/selection-move-rules.test.ts`                 | new         | 22             | the press cases for the kinds that now move, on the function           |
| `editor/plan/use-selection-move-grab.test.ts`              | new         | 22             | the press and drag cases of the hook for those kinds                   |
| `bridge/react/use-scene-proxies.test.tsx`                  | 250         | 24, 25         | its probes move out; each render gains a session; one case is replaced |
| `bridge/react/scene-proxies-test-support.tsx`              | new         | 24             | the probes, `HOUSE`, and the session that holds a graph                |
| `bridge/react/use-scene-proxies-building-graph.test.tsx`   | new         | 24             | the numbering cases                                                    |
| `bridge/react/use-scene-proxies-without-element.test.tsx`  | new         | 25             | the cases of a position that names no element                          |

A support file is a test asset for `pnpm rgb:audit` (`*-test-support.*`), so each move of a
helper rides in the `test:` commit of its cycle. If a new file still passes the limit, split it
by behavior and record the names under "Built notes".

## Order

| Pull request | Branch                                   | Cycles                              | Starts                    |
| ------------ | ---------------------------------------- | ----------------------------------- | ------------------------- |
| 1            | `feat/remove-and-move-any-element`       | 1 to 12, the records of request 1   | ADR-0263 accepted         |
| 2            | `feat/delete-nudge-and-drag-any-element` | 13 to 25, the journeys, the records | after request 1 and #1359 |

| Lane               | May edit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1, the core lane   | `core/elements/`, `core/scene/*-edit*`, `core/scene/*-kind*` (with `older-kinds.test.ts`), `core/model/paint*`, `core/commands/handlers/element-*`, `register-all-project-commands*`, `remove-paint-keys*`, `core/commands/testing/`, `core/index.ts`, `core/index.test.ts`, `session/editor-session/editor-session.ts` (line 79), the test callers of `registerAllProjectCommands`, `tests/architecture/selection-knows-no-kind.test.ts`                                                                                                                                                                                                                                                                     |
| 2, the editor lane | `editor/commands/`, `editor/shell/shell-providers.tsx`, `editor/plan/use-plan-hover*`, `use-selection-keyboard*`, `selection-key-actions*`, `selection-keyboard-test-support*`, `use-selection-move*`, `selection-move-rules*`, `selection-move-test-support*`, `move-drag*`, `move-ghost*`, `plan-view.tsx` (one removed line), `vite.config.ts` (three removed lines, cycle 16 only), `bridge/react/use-scene-proxies*`, `bridge/react/scene-proxies-test-support*`, `bridge/react/live-scene-view.tsx` (one changed call), `core/commands/handlers/transform-commands*`, `core/commands/testing/`, `core/index.ts`, the tests that dispatch the two older commands, `tests/architecture/`, `e2e/`, `docs/` |

A lane that needs a file outside its fence, or a shared config file (`eslint.config.js`,
`package.json`, a workflow), stops and tells the orchestrating session. `vite.config.ts` is a
shared config file too. The three removed lines of cycle 16 are the one edit this plan allows
there, and the edit goes to the `.ts` file, since `vite.config.js` is built from it. Name each
worktree without the text `scene-` (the Playwright project pattern matches it).

Cycles 24 and 25 touch only `bridge/react/` and share no file with cycles 13 to 23.

Local gate for every pull request: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`,
`pnpm test`, `pnpm build`, `pnpm schema:check`, and `pnpm rgb:audit --range origin/main..HEAD`.
Pull request 2 adds `pnpm build` followed by `pnpm exec playwright test --project=chromium`,
and the coverage read of cycle 16, run once more on the finished branch.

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

The pull request has four parts, in this order:

| Part                                          | Cycles   | Kind of cycle                                            |
| --------------------------------------------- | -------- | -------------------------------------------------------- |
| The three hooks gain unit tests (issue #1355) | 13 to 16 | pins (`test:`), moves (`refactor:`), one `build:` commit |
| Delete, cut, nudge, and drag                  | 17 to 22 | test first: `test:`, `feat:`, `refactor:`                |
| The two older floor commands go               | 23       | test first                                               |
| The 3D proxies                                | 24, 25   | test first: `test:`, `fix:`, `refactor:`                 |

**Where a RED for one of the three hooks lives.** Every test below runs in the `unit` project
of Vitest, under jsdom. None needs a browser. A case that states logic calls the function in
`selection-key-actions.ts` or `selection-move-rules.ts`. A case that states what the hook
passes on (the registry, the selection store, the listener) mounts the hook with `renderHook`.
A pointer event is a plain object with `clientX`, `clientY`, `button` or `buttons`, and a
`currentTarget` that is a canvas element with a fixed `getBoundingClientRect`. The journeys at
the end of this section are extra evidence, and no cycle counts on them for its RED.

### Cycle 13: pin when the plan hover names nothing

A pinning cycle. It has one `test:` commit, and no code moves (decision 19).

**Files:**

- Test: `editor/plan/use-plan-hover.test.ts`. `hoverAt` gains two options, `tool` (default
  `'select'`) and `buttons` (default `0`). A second helper mounts the hook once and returns
  its handlers and a reader of `hoveredId`, for the cases that send more than one event.
- Source: none.

**RED (each case passes when it lands):**

- Under the `draw-wall` tool, a move over the deck names nothing.
- With a button held (`buttons: 1`), a move over the deck names nothing.
- A move over the deck names the porch. A second move over the deck with a button held clears
  the name. A third move with no button names the porch again.
- A move over the deck names the porch, and `onPointerLeave` then clears the name.
- A move over the deck names the porch under the select tool. After a rerender with the
  `draw-wall` tool, the next move over the deck clears the name.

**Review focus:** the reviewer breaks each of these by hand and sees a case fail: each half
of the condition at line 38 of `use-plan-hover.ts`, the write at line 39, and the write at
line 51. The existing cases already hold lines 42 to 49.

**Commits:** `test: pin when the plan hover names nothing`.

### Cycle 14: pin the selection keys, then move the key handling out of the hook

A pinning cycle with one move. The `test:` commit states what the keys do today, through the
mounted hook. The `refactor:` commit moves the key handling to a file without React and
changes no test.

**Files:**

- Test: `editor/plan/selection-keyboard-test-support.ts` (new). `buildEditorWithSelectedWall`,
  `mountKeyboardOwners`, and `mountSelectionKeyboard` move here from
  `use-selection-keyboard.test.ts`. `mountSelectionKeyboard` takes a second argument with the
  optional fields `tool`, `activeFloorId`, and `clipboard`, and returns the clipboard store
  and the `rerender` and `unmount` of `renderHook`. A new `pressKey(key, modifiers)`
  dispatches a cancelable `keydown` on `window` and returns the event, so a case can read
  `defaultPrevented`.
- Test: `editor/plan/use-selection-keyboard-nudge.test.ts` (new). The two cases under "nudging
  a selection with the arrow keys" (lines 103 to 127 of `use-selection-keyboard.test.ts`) move
  here, and the nudge pins join them.
- Test: `editor/plan/use-selection-keyboard-clipboard.test.ts` (new, the clipboard pins).
- Test: `editor/plan/use-selection-keyboard.test.ts` keeps "leaving the select tool" and
  "deleting a selection from the keyboard", and gains the listener pins.
- Source, in the `refactor:` commit only: `editor/plan/selection-key-actions.ts` (new),
  `editor/plan/use-selection-keyboard.ts`.

**How a pin reads its result.** The editor of the support file holds a real session. A pin
reads the document (`session.getProject()`), the selection store, the clipboard store, and
`session.canUndo()`, and it counts dispatches with `vi.spyOn(session, 'dispatch')`. It does
not compare a dispatched command with `translateEntities(...)` or `deleteEntities(...)`,
because cycles 18 and 19 replace those two commands and the pins must hold across them.

**RED, the nudge pins (each passes when it lands):**

- ArrowRight moves both ends of the selected wall by (100, 0). ArrowLeft moves them by
  (-100, 0), ArrowUp by (0, 100), and ArrowDown by (0, -100).
- Shift with ArrowRight moves the wall by (1000, 0).
- Two presses are two dispatches, and two undo steps return the wall to where it was.
- With nothing selected, an arrow key dispatches nothing.
- An arrow key that moved the wall is default-prevented. A key that is no shortcut (`a`)
  dispatches nothing and is not default-prevented.
- With `activeFloorId: null` and one floor in the project, ArrowRight still moves the wall.

**RED, the clipboard pins (each passes when it lands):**

- Ctrl with `c` and the wall selected: the clipboard store holds a snapshot with that wall,
  the document is unchanged, the selection is unchanged, and the event is default-prevented.
  Meta with `c` gives the same result, and so does an uppercase `C`.
- Ctrl with `c` and nothing selected writes nothing to the clipboard store.
- Ctrl with `x` and the wall selected: the clipboard store holds the wall, the wall is gone
  from the document, the selection is empty, and one undo step brings the wall back.
- Ctrl with `x` and nothing selected: no clipboard write and no dispatch.
- Ctrl with `v` after a copy: the floor holds two walls, the ends of the new wall lie
  (300, 300) from the ends of the first, and the selection holds the new wall only. The paste
  waits for the clipboard read, so the case waits with `vi.waitFor`.
- Ctrl with `v` and an empty clipboard store dispatches nothing.
- `c`, `x`, and `v` with neither Ctrl nor Meta write nothing to the clipboard store and
  dispatch nothing.
- A project with no floor (an empty project before any `addFloor`) and a selection that holds
  a wall key: Ctrl with `c` writes nothing and throws nothing.
- With a stand-in for the system clipboard (`navigator.clipboard` stubbed with `readText` and
  `writeText`, removed again after each case): a copy calls `writeText` with
  `serializeClipboard(<the snapshot>)`, and a paste takes the payload of `readText` in
  preference to the clipboard store. jsdom has no `navigator.clipboard`, so every other case
  runs on the clipboard store alone.

**RED, the listener pins (each passes when it lands):**

- Mounted under the `draw-wall` tool, an arrow key dispatches nothing.
- After a rerender from `select` to `draw-wall`, an arrow key dispatches nothing.
- After the hook unmounts, an arrow key dispatches nothing.

**The move (`refactor:`).** These leave `use-selection-keyboard.ts` for
`selection-key-actions.ts`, unchanged but for two names: the three constants, `activeFloor`,
`nudgeDelta`, `pastedSelection`, `copySelection`, `deleteSelection`, `pasteSelection`,
`KeyAction`, `handleClipboardKey`, `handleNudgeKey`, `SelectionKeyboardContext` (exported as
`SelectionKeyContext`), and `handleKeyDown` (exported as `handleSelectionKey`). The hook file
keeps `SelectionKeyboardDeps`, `useSelectionScopedToSelectTool`, and `useSelectionKeyboard`,
whose effect builds the context and calls `handleSelectionKey`. The comment about Delete and
Backspace moves with `handleNudgeKey`.

**Interfaces produced:**

```ts
// editor/plan/selection-key-actions.ts (no import of React)
export interface SelectionKeyContext {
  session: EditorSession
  selection: SelectionStore
  clipboard: ClipboardStore
  selectedIds: ReadonlySet<string>
  /** The floor the clipboard keys read and write; null before any floor is selected. */
  activeFloorId: string | null
}

/** One keydown under the select tool: an arrow key nudges; copy, cut, and paste use the clipboard. */
export function handleSelectionKey(event: KeyboardEvent, context: SelectionKeyContext): void
```

**Review focus:** the `refactor:` commit changes no test file and no behavior, and every pin
passes before and after it. `selection-key-actions.ts` imports no React. The reviewer breaks
these by hand and sees a pin fail: each case of `nudgeDelta`, the shift step, the fallback in
`activeFloor`, the return for a project with no floor, each branch of `handleClipboardKey`,
and the return in the effect for another tool.

**Commits:** `test: pin the arrow keys and the clipboard keys of a selection`,
`refactor: move the selection key handling out of the hook`.

### Cycle 15: pin the selection drag, then move its press rule and its snap rule out of the hook

A pinning cycle with one move, as cycle 14 is.

**Files:**

- Test: `editor/plan/selection-move-test-support.ts` (new). The sample nodes (`wall`,
  `underlay`, `roof`, `stack`, `stair`, `porch`), the viewport constants, `pressAmong`,
  `pressAt`, and `pressOnWall` move here from `use-selection-move.test.ts`. A new
  `mountSelectionMove(scene, options)` mounts the hook once and returns `press(world, button)`,
  `move(world)`, `release(world)`, readers of `ghost` and `readout`, and the `dispatch` spy.
  Its options are `tool` (default `'select'`), `activeFloorId` (default `'g'`), and `floors`
  (the floors that the stand-in session returns from `getProject()`, default one floor with
  the id `'g'`).
- Test: `editor/plan/use-selection-move-drag.test.ts` (new, the pins below).
- Test: `editor/plan/use-selection-move.test.ts` reads the support file. No case changes.
- Source, in the `refactor:` commit only: `editor/plan/selection-move-rules.ts` (new),
  `editor/plan/use-selection-move.ts`.

**RED (each case passes when it lands):**

- With no drag begun, a move and a release are not consumed, the ghost stays empty, and
  nothing is dispatched.
- A press on the selected wall and a move by (500, 300): the move is consumed, the ghost is
  the wall segment moved by (500, 300), and a readout is shown.
- A release there: it is consumed, `dispatch` is called once with
  `translateEntities('g', ['a'], { x: 500, y: 300 })`, the ghost is empty, and the readout is
  gone.
- A release at the grab point is consumed and dispatches nothing.
- With `activeFloorId: null` and the floors `[{ id: 'first' }]`, the command names `'first'`.
- With `activeFloorId: null` and no floor, the release is consumed, the ghost is cleared, and
  nothing is dispatched.
- The snap pulls the ghost and the commit alike. A second wall is not selected, and one of
  its ends lies off the 100 mm grid. A move that brings the start of the selected wall within
  the snap radius of that end (12 px, which is 12 mm at scale 1) shows a ghost whose start is
  on that end, and the release commits the same delta.
- The selected wall is no snap target for its own move. Grid snap is on by default
  (`editor/plan/snap-preferences.ts`, lines 53 to 57) and has no tolerance
  (`editor/plan/snap.ts`, lines 321 to 326), and `endMoveDrag` commits the snapped delta
  (`editor/plan/move-drag.ts`, lines 94 to 106). So the case uses the default snap. The
  selected wall starts off the grid, and a move of a few millimeters commits the
  grid-snapped delta, which is nonzero: the start of the wall lands on a grid point, and the
  ghost agrees. If the selected wall were its own snap target, the start would snap back to
  where the wall was and the commit would be empty. Breaking the
  `!deps.selectedIds.has(wall.id)` filter at `editor/plan/use-selection-move.ts` line 93 must
  make this case fail. The case builds its own wall, since the sample wall lies on the grid.
- Under the `draw-wall` tool, a press on the selected wall is not consumed. Under the select
  tool, a press with a button that is not the primary one is not consumed.

The pins of where a press begins a drag are the existing cases of `use-selection-move.test.ts`.

**The move (`refactor:`).** `grabsSelection` and the ghost lookup of `beginDrag` become
`selectionGrabGhost`. The body of the callback in `useMoveSnapResolver` becomes
`moveSnapPoint`. The hook keeps its state, `useMoveSnapResolver` (which now calls
`moveSnapPoint`), `beginDrag`, `pointerDown`, `pointerMove`, `pointerUp`, and `moveFloorId`.

**Interfaces produced:**

```ts
// editor/plan/selection-move-rules.ts (no import of React)

/** What a press reads: the selectables of the hit test, with the whole graph. */
export interface SelectionGrabScene extends PlanSelectables {
  readonly graph: SceneGraph
}

/**
 * The ghost that a press at `world` begins, or null when the press begins no drag of the
 * selection: it hit nothing, it hit an underlay, it hit an element that is not selected, or
 * the selection has no ghost.
 */
export function selectionGrabGhost(
  scene: SelectionGrabScene,
  selectedIds: ReadonlySet<string>,
  world: Point,
): readonly PreviewSegment[] | null

/** What the snap of a move reads. */
export interface MoveSnapScene {
  readonly walls: readonly WallSceneNode[]
  readonly selectedIds: ReadonlySet<string>
  readonly viewport: Viewport
  readonly preferences: SnapPreferences
}

/** The point snapped to the walls that are not selected, or the point itself when nothing is near. */
export function moveSnapPoint(scene: MoveSnapScene, point: Point): Point
```

`SelectionGrabScene` has the shape that cycle 21 names `MoveGhostScene`. The refactor step of
cycle 22 may replace it with that type. `move-ghost.ts` must not import this file, since this
file imports `move-ghost.ts` from cycle 22 on.

**Review focus:** the `refactor:` commit changes no test file and no behavior.
`selection-move-rules.ts` imports no React and reads no event. The reviewer breaks these by
hand and sees a pin fail: the filter of the selected walls in the snap, the fallback and the
missing floor in `moveFloorId`, the reset of the ghost and the readout at the release, and
each half of the condition in `pointerDown`.

**Commits:** `test: pin the move, the release, and the snap of a selection drag`,
`refactor: move the press rule and the snap rule of the selection drag out of the hook`.

### Cycle 16: the three hooks count toward coverage

One `build:` commit and one `docs:` commit. They have no test of their own. The pins of cycles 13 to 15 are its evidence.

**Files:**

- `vite.config.ts`: the lines `'editor/plan/use-plan-hover.ts'` (line 69),
  `'editor/plan/use-selection-move.ts'` (line 73), and
  `'editor/plan/use-selection-keyboard.ts'` (line 74) leave `coverage.exclude`. Edit the `.ts`
  file.

The `build:` commit edits no source. The last sentence of the JSDoc of `usePlanHover` in
`editor/plan/use-plan-hover.ts` (lines 29 and 30, "Coverage-excluded glue validated by the
hover-preview end-to-end spec, since jsdom has no 2D Canvas.") goes in a separate `docs:`
commit right after it. It is the only comment in the three hooks that names the exclusion.

**The check, before the commit.** Run
`pnpm exec vitest run --project unit --coverage editor/plan` and read the rows of
`use-plan-hover.ts`, `use-selection-keyboard.ts`, `selection-key-actions.ts`,
`use-selection-move.ts`, and `selection-move-rules.ts`. Each must show no uncovered line and
no uncovered branch. A line or a branch that is still uncovered gets a pin first, as a `test:`
commit in the file of its hook, and the reviewer breaks that line by hand, as in the pinning
cycles. Copy the five rows into "Built notes".

**Review focus:** the diff of `vite.config.ts` is three removed lines, and no other entry of
the list moves. Issue #1355 is closed by this pull request, not by this commit.

**Commits:** `build: count the plan hover and the selection hooks toward coverage`,
`docs: drop the coverage exclusion note from the plan hover hook`.

### Cycle 17: Delete removes every selected element in one step

This cycle changes none of the three hooks.

**Files:**

- Test: `editor/commands/delete-selection-command.test.ts` (new, every Delete case),
  `editor/commands/editor-commands-test-support.ts` (new: `buildContext`, `sofaPiece`, and
  `commandById` move here from `editor-commands.test.ts`, and the context gains `kinds`),
  `editor/commands/editor-commands.test.ts` (keeps the undo, redo, deselect, and palette
  cases; its Delete cases, lines 133 to 209 and the second `describe` at line 233, move to the
  new file in this commit), and the test assets that build a
  `CommandContext` (`editor/plan/selection-keyboard-test-support.ts`, which holds
  `mountKeyboardOwners` since cycle 14, `editor/commands/entrance-commands.test.ts`,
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

### Cycle 18: cut removes what it copied

**Files:**

- Test: `editor/plan/selection-key-actions-cut.test.ts` (new). Each case calls
  `handleSelectionKey` with a `KeyboardEvent` and a context.
  `editor/plan/selection-keyboard-test-support.ts` gains `keyContextOf(editor, overrides)`,
  which builds a `SelectionKeyContext` from the editor of the support file with a new
  clipboard store.
- Source: `editor/plan/selection-key-actions.ts`. The hook file does not change.

**RED (unit level, on the function):**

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

The cut pins of cycle 14 (a lone wall, and nothing selected) hold before and after this cycle.

**GREEN:** build the references from the snapshot (`walls`, `openings`, `dimensions`) with the
kind ids that `pastedSelection` already imports; dispatch `removeElements`. This file names
kinds for the clipboard and stays off the list of shared files.

**Review focus:** every line the `feat:` commit adds to `selection-key-actions.ts` is run by a
case of the new test file (`pnpm green:proof` checks it, now that the file counts).

**Commits:** `test: specify that cut removes what it copied through the element command`,
`feat: cut through the element remove command`, `refactor: ...`.

### Cycle 19: the arrow keys move every selected element that can move

**Files:**

- Test: `editor/plan/selection-key-actions-nudge.test.ts` (new). Each case calls
  `handleSelectionKey` with a context that holds `kinds`.
- Test: `editor/plan/use-selection-keyboard-nudge.test.ts` gains one case through the mounted
  hook (the last RED case below).
- Test: `editor/plan/selection-keyboard-test-support.ts`: `keyContextOf` gains `kinds`
  (default the built-in registry), and `mountSelectionKeyboard` takes an optional `kinds` and
  wraps the hook in an `ElementKindsProvider` when it is given.
- Source: `editor/plan/selection-key-actions.ts` (`SelectionKeyContext` gains
  `kinds: ElementKindRegistry`, and the nudge reads it), `editor/plan/use-selection-keyboard.ts`
  (the context gains `kinds` from `useElementKinds()`).

**RED (unit level, on the function):**

- ArrowRight with a wall, a furniture piece, and a chimney stack selected dispatches one
  `translateElements(<the three references>, { x: 100, y: 0 })`.
- Shift with an arrow key uses 1000 mm. Up adds to y and Down subtracts, as today.
- A selection of a wall and an opening on it: the command names the wall only.
- A selection of one opening, or of rooms only: no dispatch (today a lone opening leaves an
  empty undo step).
- Two presses are two dispatches.
- A focused button or field keeps its arrow keys, as today (`ownsKeystroke`). The existing
  case of `use-selection-keyboard-nudge.test.ts` holds, and no case is added for it.
- A context whose registry is a fake with one kind without `translate`: no dispatch.

**RED (unit level, through the mounted hook):**

- Mounted under an `ElementKindsProvider` whose registry holds one fake kind with
  `translate`, with an element of that kind selected, ArrowRight dispatches
  `translateElements([<that reference>], { x: 100, y: 0 })`. A real session would throw
  `Element kind "..." is not registered` for the fake kind
  (`core/commands/handlers/element-commands.ts`, line 50), so the case replaces the dispatch
  with `vi.spyOn(session, 'dispatch').mockImplementation(() => {})` and asserts the command
  the spy received. This shows that the hook passes
  the registry of `useElementKinds()` and not the built-in list.

The nudge pins of cycle 14 hold before and after this cycle.

**GREEN:** `translatableElements(context.kinds, context.selection.getSelectedElements())`;
dispatch when it is not empty. The floor lookup stays for the clipboard keys only, so the pin
of cycle 14 for a project with no floor still runs its return. A nudge with no active floor is
no case of this cycle: it works today, since `activeFloor` falls back to the first floor, so a
test of it would pass before the code changes.

**Review focus:** the one line the `feat:` commit adds to the hook (the `kinds` of the
context) is run by the hook case, and every line it adds to `selection-key-actions.ts` by the
function cases.

**Commits:** `test: specify that the arrow keys move every selected element that can move`,
`feat: nudge every selected element that can move`, `refactor: ...`.

### Cycle 20: the selection drag commits one element move

**Files:**

- Test: `editor/plan/move-drag.test.ts` (the three `endMoveDrag` calls, at lines 104, 125, and
  135, pass `elements` in place of `floorId` and `entityIds`).
- Test: `editor/plan/use-selection-move-commit.test.ts` (new, the hook cases below).
- Test: `editor/plan/use-selection-move-drag.test.ts`: the release pin of cycle 15 expects
  `translateElements([<the wall reference>], { x: 500, y: 300 })`, and the snap pins expect
  the same command shape. The two pins of the floor (`activeFloorId: null` with a first floor,
  and no floor) go, since the code they pin goes.
- Test: `editor/plan/selection-move-test-support.ts`: `mountSelectionMove`, `pressAmong`, and
  `pressAt` stop passing `activeFloorId`, lose the `floors` option, and wrap the hook in a
  `SelectionProvider`. The store is built from the selected references, and `selectedIds` is
  its `getSelectedIds()`, so the keys and the references agree.
  `use-selection-move.test.ts` gains no case.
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

**RED (unit level):**

- `endMoveDrag` returns `translateElements(commit.elements, <the snapped delta>)`. The case
  "returns to idle and emits a translate command for the pointer delta" is rewritten to this.
- A release at the grab point returns no command, as today.
- An empty `elements` returns no command.
- In the hook: a drag of a selection of a wall and a furniture piece, grabbed by the wall,
  dispatches one command that names both.
- In the hook: a selection of a wall and its room gives a command that names the wall only.
- The snapped delta is the one the ghost showed (the snap pins of cycle 15 hold, with the new
  command shape).

**GREEN:** the hook reads `useSelection()` and, at the release,
`translatableElements(kinds, selection.getSelectedElements())`. `moveFloorId`, the
`activeFloorId` dependency, and the import of `selectedEntityIds` go. The JSDoc of
`useSelectionMove` (line 188) names `translateEntities` today; it names `translateElements`
and no longer says "walls and dimensions".

**The architecture test.** The `test:` commit adds `editor/plan/move-drag.ts` to
`SHARED_FILES`.

**Review focus:** every line the `feat:` commit adds to `use-selection-move.ts` is run by a
hook case of `use-selection-move-commit.test.ts` or `use-selection-move-drag.test.ts`.

**Commits:** `test: specify that a selection drag commits one element move`,
`feat: commit a selection drag as one element move`, `refactor: ...`.

### Cycle 21: the drag ghost shows every element that moves

This cycle changes none of the three hooks.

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

### Cycle 22: a press on a selected stack, roof, or porch begins the drag

**Files:**

- Test: `editor/plan/selection-move-rules.test.ts` (new, the cases on `selectionGrabGhost`; it
  reads the sample nodes of `selection-move-test-support.ts`).
- Test: `editor/plan/use-selection-move-grab.test.ts` (new, the hook cases below).
- Test: `editor/plan/use-selection-move.test.ts`: four cases go, and none is added. They are
  the roof case at line 162 ("leaves a press on a selected roof to the click selection, since
  a roof cannot be moved") and the three cases of the `it.each` at line 180 (a selected stack,
  stair, and porch "cannot be moved").
- Source: `editor/plan/selection-move-rules.ts`. The hook file changes only if `beginDrag`
  needs it, and then a hook case below runs the changed line.

**RED (unit level, on `selectionGrabGhost`):**

- A press on a selected chimney stack, with only the stack selected, gives four segments, the
  sides of its bounds. This replaces the stack case of the `it.each`.
- A press on a line of a selected roof gives four segments. This replaces the roof case.
- A press on a selected porch gives four segments. This replaces the porch case.
- A press on a selected stair, with only the stair selected, gives four segments. This
  replaces the stair case. In the app the stair's own drag takes that press first
  (`compose-pointer-handlers.ts` asks it before the selection drag, decision 15), so the user
  sees no change for a lone stair.
- A press on a selected room, with rooms only selected, gives null (the ghost is empty).
- A press on an underlay gives null, selected or not, as today.
- A selection of a wall and a furniture piece, pressed on the furniture piece, gives the wall
  segment and then the four sides of the piece.
- For a selection of walls and dimensions only, the result equals
  `selectionGhostSegments(scene.graph, selectedIds)`, as today.

**RED (unit level, through the mounted hook):**

- A press on a selected chimney stack begins a drag: the hook returns true and the ghost holds
  four segments.
- A drag of that stack by 500 mm to the right dispatches
  `translateElements([<the stack>], { x: 500, y: 0 })`. The low corner of the stack's bounds
  is the snap anchor, so the case uses a stack whose low corner lies on the 100 mm grid, with
  no wall near.
- A selection of a wall and a furniture piece, pressed on the furniture piece, begins the
  selection drag, and the command of the release names both.

**GREEN:** `selectionGrabGhost` calls `moveGhostSegments(scene, selectedIds)` in place of
`selectionGhostSegments(scene.graph, selectedIds)`.

**Commits:** `test: specify that a selected stack, roof, or porch can be dragged`,
`feat: drag a selected stack, roof, or porch`, `refactor: ...`.

### Cycle 23: the two older floor commands go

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
  `translateEntities` after cycle 20).
- Not changed: `editor/plan/selection-entities.ts`. No function there loses every caller.
  `selectedEntityIds` stays for the clipboard keys (`selection-key-actions.ts` since cycle
  14), `transformableEntityIds` for the rotate control (`editor/shell/inspector.tsx`, line
  431), and `selectionGhostSegments` for `move-ghost.ts`.

**RED:** the `test:` commit removes the samples of the two commands, so "give sample
parameters to every registered command" fails while they are still registered, and the count
test fails at 87.

**GREEN:** remove the two commands. After this cycle
`grep -rn "delete-entities\|translate-entities\|deleteEntities\|translateEntities" core session bridge editor app tests e2e`
gives nothing. The grep reads comments and tests too. Two comments name an older command
today: line 6 of `editor/commands/editor-commands.ts`, which goes with the import in cycle 17,
and the JSDoc at line 188 of `editor/plan/use-selection-move.ts`, which cycle 20 rewrites. The
release pins of cycle 15 name `translateEntities` until cycle 20 rewrites them.

**Commits:** `test: specify the command set without the floor delete and translate commands`,
`feat: remove the floor delete and translate commands that the element commands replace`,
`refactor: ...`.

### Cycle 24: a 3D proxy takes its number from the building graph

**Files:**

- Test: `bridge/react/scene-proxies-test-support.tsx` (new). `bareNode`, `HOUSE`,
  `LabelsProbe`, `labelsOf`, and `positionsOfIds` move here from `use-scene-proxies.test.tsx`.
  A new `sessionHolding(graph)` returns a stand-in session with `subscribe` and
  `getSceneGraph`. `labelsOf(graph, positions, registry)` keeps its arguments and wraps the
  probe in an `EditorSessionProvider` with `sessionHolding(graph)`.
- Test: `bridge/react/use-scene-proxies.test.tsx`: the two call sites change, `labelsOf`
  (line 150, which the furniture cases at lines 93 to 108 go through) and `selectorOf`
  (line 233). Each calls `useSceneProxies(kinds)` and gains the provider. Every case keeps
  its expectation.
- Test: `bridge/react/use-scene-proxies-building-graph.test.tsx` (new, the cases below).
- Source: `bridge/react/use-scene-proxies.ts`, `bridge/react/live-scene-view.tsx` (line 181,
  the only production caller, drops the graph argument; `ELEMENT_KINDS` stays).

**Interfaces produced:**

```ts
// bridge/react/use-scene-proxies.ts
/**
 * The 3D proxies: a label and a screen position for each element the engine reports. The
 * labels are numbered in the building graph of the session, as the plan proxies are, so an
 * element has one name in both views.
 */
export function useSceneProxies(kinds: ElementKindRegistry): SceneProxies
```

`SceneProxies` is the object the hook returns today (`proxies`, `selectedIds`, `onSelect`,
`setPositions`). Naming the type is optional.

**RED:**

- The session holds a graph with four walls on the ground floor and one wall on the upper
  floor. A position for the upper wall is labeled "Wall 5".
- That label equals the entry of the wall key in
  `elementLabels(<the same graph>, kinds, { assetNames })`, which is what
  `editor/plan/use-overlay-entities.ts` shows in the plan.
- A position for the first ground floor wall is labeled "Wall 1", so a project with one floor
  reads as before.
- With a real session (`createEditorSession` from `session/testing`, one wall on each of two
  floors): the labels equal those of `elementLabels` over `session.getSceneGraph()`. After a
  dispatch that adds a wall to the ground floor, they equal those of the new graph, and the
  new wall has a label. This shows that the hook follows the session.
- The cases of `use-scene-proxies.test.tsx` hold with the new call.

Under the old `useSceneProxies(graph, kinds)` signature the new call crashes with a
`TypeError` (`bridge/react/use-scene-proxies.ts`, line 21), for every case, since the hook
still takes the graph first. The crash alone is not the right failure. The RED must include
at least one case that asserts the "Wall N" label taken from the building graph (the first
and the fourth case do), so that the case fails for the wrong label once the call shape is
fixed. Those two cases state the owner's rule.

**GREEN:** the hook reads `useSceneGraph()` and drops the graph parameter. `live-scene-view.tsx`
drops the argument. Nothing else in `live-scene-view.tsx` changes: the engine still gets the
shown graph.

**The end-to-end locators.** `grep -rnE "Wall [0-9]" e2e` gives four lines, in
`e2e/tests/journeys/perceived-color-readout.spec.ts` (lines 44 and 50) and
`e2e/tests/journeys/wall-fade-by-distance.spec.ts` (lines 21 and 22). Both specs use one
floor, where the number from the building graph is the number from the shown graph, so no
literal changes. `close-doors-and-windows.spec.ts` picks "Double Hung Window 1" from the 3D
list on one floor and holds too. Run the three specs after the `fix:` commit.

**Review focus:** `use-scene-proxies.ts` imports nothing new from outside `bridge/` and
`core/`. No caller passes a graph. The label a wall has in the 3D list is the label it has in
the plan list for the same document.

**Commits:** `test: specify that a 3D proxy takes its number from the building graph`,
`fix: number the 3D proxies from the building graph`, `refactor: ...`.

### Cycle 25: a mesh that belongs to no element gets no 3D proxy

**Why the proxy exists today.** `engine/scene/entity-screen-positions.ts` gives each mesh the
id of its nearest ancestor that carries `userData.entityId`. A junction fill carries none
(`engine/scene/junction-fill-builder.ts`, ADR-0082), and the floor group carries the node id
`floor:<id>` (`engine/scene/floor-subgroups.ts`, line 13). So the fill, and any other mesh
under the floor group with no tag of its own, comes back as a position with the id
`floor:<id>`. `useSceneProxies` finds no label for it and shows the id.

**Files:**

- Test: `bridge/react/use-scene-proxies.test.tsx`: the case "keeps the id as the label of a
  position that no element carries" is replaced by the first case below.
- Test: `bridge/react/use-scene-proxies-without-element.test.tsx` (new, the other cases).
- Source: `bridge/react/use-scene-proxies.ts`.

**RED:**

- The positions `['mystery:m1']` over `HOUSE` give no proxy.
- The positions `['floor:demo', 'wall:w1']` over `HOUSE` give one proxy, labeled "Wall 1".
- Fed by the engine: a real session with three walls that meet at a T-junction, as in
  `core/topology/junction-fill.test.ts` line 27. Junction fills exist only where three or
  more walls meet (`core/topology/junction-fill.ts`, lines 59 to 61 and 80, and the pin
  "a clean two-way corner no fill" at line 176 of its test), so a two-wall corner has no
  fill mesh. The graph is built with `sceneOnce` and read with `entityScreenPositions`, as
  `positionsOfScene` does for a furniture piece. The case first asserts that the fill mesh
  exists, and that the positions hold an id that starts with `floor:` (its premise). Then it
  asserts that the fill mesh has no proxy: the proxies built from those positions hold no
  such id, and each label is a wall label. If the built scene has no fill mesh or gives no
  `floor:` position, stop and tell the orchestrating session, because the premise of the
  cycle is then wrong.
- With a real session: the position of a wall that was removed from the document gives no
  proxy.
- `onSelect` with an id that is no element key still leaves the selection as it is (the
  existing case holds).

**GREEN:** build a proxy only for a position whose id has a label
(`positions.flatMap(...)`). The fallback `?? p.id` goes.

**Review focus:** the hook names no kind and no prefix: the rule is "no label, no proxy", not
"no `floor:`". The engine does not change. The pick rule of the selection plan agrees: a pick
on a junction fill gives `element: null`, and now the list of proxies holds no entry for it.

**Commits:** `test: specify that a mesh of no element gets no 3D proxy`,
`fix: give no 3D proxy to a mesh that belongs to no element`, `refactor: ...`.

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
- `e2e/tests/journeys/a-wall-has-one-number-in-both-views.spec.ts` (new, for cycles 24 and
  25). Draw three walls that meet at a T-junction on the ground floor. Add an upper floor and draw
  three walls that meet at a T-junction on it, as `draw-wall-on-active-floor.spec.ts` and
  `switch-floor.spec.ts` do. With the upper floor active, read the names of the wall proxies
  in the plan: they start with "Wall 4", "Wall 5", and "Wall 6". In the list of 3D entities (the listbox
  named "3D entities", read as `close-openings-window.ts` reads it), with the default scope of
  this floor, expect an option named "Wall 4", one named "Wall 5", and one named "Wall 6", no
  option named "Wall 1", and no option whose name starts with `floor:`. Before that, the
  journey asserts that the junction fill mesh of the upper floor exists (for example through
  the scene probe the harness exposes), and only then that it has no proxy. If the fill
  mesh does not exist, the journey stops, because its premise is wrong.
- Add the journeys to `e2e/journey-coverage.json` if `pnpm integration:audit` asks for it.
- Run `delete-selection.spec.ts`, `marquee-multiselect.spec.ts`,
  `move-selection-on-active-floor.spec.ts`, `load-underlay-on-active-floor.spec.ts`,
  `move-underlay-live-preview.spec.ts`, `select-a-roof-and-a-chimney-in-the-plan.spec.ts`,
  `paste-on-active-floor.spec.ts`, `place-furniture.spec.ts`,
  `e2e/tests/select-hover-preview.spec.ts`, `perceived-color-readout.spec.ts`,
  `wall-fade-by-distance.spec.ts`, and `close-doors-and-windows.spec.ts`, and read the job log
  for the word "flaky". CI runs all of `e2e/tests`, so run the whole chromium project once
  before the push.
- The journeys are not the RED of any cycle. Each cycle that changes one of the three hooks
  has its failing unit test in the cycle itself.

### Records for pull request 2 (the `docs:` commits)

- ADR-0263: a dated note under "Status" that the editor part is built. The note of
  2026-12-13 about the three additions of the owner is already there.
- Issue #1355: the pull request closes it (`Closes #1355` in the description). Check
  `closingIssuesReferences` after the pull request opens, so that it names #1355 and nothing
  else by accident.
- `docs/plans/2026-12-13-element-selection-and-hit-test.md`, two dated notes for owner
  decision 5. At line 942 ("A position whose id has no label keeps the id as its label, as
  today"): from cycle 25 of this plan such a position gets no proxy. At line 1405 ("the floor
  group is skipped as today"): the floor group was not skipped, a junction fill came back
  under its id, and cycle 25 of this plan drops it in `useSceneProxies`. Pull request 4 of
  that plan keeps the rule when it adds the element tag.
- ADR-0262: a dated note where it says that the 3D proxies show the label. The labels are
  numbered in the building graph in both views, and a position with no label gets no proxy.
- ADR-0066 (line 135 names `useSceneProxies(graph, kinds)`): a dated note under "Status" that
  the hook takes the registry only and reads the building graph from the session, and that a
  mesh of no element has no proxy.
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
- A real change of the active floor clears the selection (2026-12-13, `6376025f1`, risk 1).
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
- Cycle 16 coverage: `use-plan-hover.ts`, `use-selection-keyboard.ts`,
  `selection-key-actions.ts`, `use-selection-move.ts`, `selection-move-rules.ts`, and the new
  `snap-context.ts` each show 100 percent of lines and of branches. Two rounds of pins came
  first: the paste of an opening or a dimension, the move with snapping off, and the origin and
  open vertices of the snap context (`0d3eec282`), then the trace points and the free angle of
  the snap context (`bf595bcfd`).
- The snap context moved out of `use-snapping.ts` into `editor/plan/snap-context.ts`, a module
  with no React. Its tests live in `snap-context.test.ts`, renamed from `use-snapping.test.ts`.
- Test files that were split or gained support files: `use-selection-keyboard*.test.ts` and
  `selection-key-actions-*.test.ts` (with `selection-keyboard-test-support.ts`),
  `use-selection-move-*.test.ts` (with `selection-move-test-support.ts`),
  `editor-commands-test-support.ts`, and `use-scene-proxies-building-graph.test.tsx` and
  `use-scene-proxies-without-element.test.tsx`, whose helpers sit in
  `bridge/react/scene-proxies-test-support.ts`.
- Pins beyond this plan: the cycle 22 roof case expects the wall and the four sides of the roof
  as the grab ghost. Cycle 25 also changed the real-session case of cycle 24, which now expects
  no proxy for a wall that is not yet added to the building graph.

## Review focus

**No kind in the shared code.** These files hold no kind id, no node prefix, and no import of
a kind file: `core/elements/element-edit.ts`, `core/elements/project-slices.ts`,
`core/commands/handlers/element-commands.ts`, `editor/commands/editor-commands.ts`,
`editor/plan/move-drag.ts`. `tests/architecture/selection-knows-no-kind.test.ts` checks them.
`editor/plan/move-ghost.ts`, `editor/plan/selection-key-actions.ts`, and
`editor/plan/selection-move-rules.ts` are not on the list, for the reasons in decisions 14,
11, and 20.

**A unit test for every change to the three hooks.** From cycle 16 on, a `feat:` or `fix:`
commit that touches `use-plan-hover.ts`, `use-selection-keyboard.ts`,
`selection-key-actions.ts`, `use-selection-move.ts`, or `selection-move-rules.ts` has a
failing unit test in the `test:` commit before it, and that test runs every line the commit
adds. A journey does not stand in for it. `vite.config.ts` gains no new exclusion in this pull
request.

**A pin is seen to fail.** For cycles 13 to 15 the reviewer's report names each line that was
broken by hand and the pin that caught it. A pin that no broken line can fail is removed or
rewritten in a `test:` commit.

**A move changes nothing.** The `refactor:` commits of cycles 14 and 15 change no test file,
and the diff of each hook is lines that left for the new file plus the calls that replace
them.

**One name in both views.** For one document, the label of an element in the 3D list equals
its label in the plan list. The 3D list holds an entry only for an element.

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
   in the 3D view, made while its floor was not active, and the 3D view shows the removal, so
   the user sees the result. The undo step returns it. A real change of the active floor
   clears the selection (`FloorSwitchSelectionClearer` in `editor/shell/shell-providers.tsx`,
   commit `6376025f1`), so an element on another floor stays selected only until the user
   switches floors. A filter of the selected references by the active floor was considered
   and not taken: it would undo the cross-floor case in the 3D view, and it would leave a
   selection that Delete ignores while the inspector still edits it. A selection made in the
   3D view on another floor still survives hiding the 3D pane or changing the 3D scope.
   Issue #1366 tracks it.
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
8. **`plan-view.tsx` is over the line limit.** Cycle 20 only removes a line from it, and no
   other cycle edits it.
9. **The cycle count is far above the outline.** The outline of the element plan gave about 4
   cycles for this slice. Nine kinds, two commands, and four editor paths give 19. The three
   additions of the owner on 2026-12-13 give 6 more, so the plan has 25. Each is small.
10. **Removing two exported commands.** Nothing outside the repository can call them: the
    command history is not stored and there is no extension API for commands yet. The
    changelog of the next release lists the removal through the `feat:` subject.
11. **A moved wall leaves its roof and its porch behind.** A roof and a porch refer to no wall
    by id, so a nudge or a drag of a wall moves neither, and an attached porch edge then lies
    off the wall. A selection that holds all of them moves together. The older command
    behaves the same way, so nothing gets worse. Issue 5 of the records tracks it.
12. **A pin that passes when it lands proves less than a test that failed first.** A pin can
    state the wrong thing and still pass, or state nothing. The reviewer breaks each pinned
    line by hand (see "Review focus"). `pnpm green:proof` pairs the pins with the `feat:`
    commit of cycle 17, as part of its set of `test:` commits. That set passes its first check
    because the Delete cases of cycle 17 fail before that commit.
13. **A pin may fix an accident.** The pins state what the code does today, right or not. Two
    known cases are left out on purpose, because later cycles change them: a cut of a lone
    opening (cycle 18) and an arrow key on a lone opening (cycle 19). A pin that turns out to
    state a defect is reported to the orchestrating session and is not committed.
14. **The 3D list loses every entry that named no element.** The junction fill is the known
    one. Any other mesh under the floor group with no tag of its own was folded into the same
    `floor:<id>` entry, so it never had an entry of its own, and it has none after cycle 25.
    Pull request 4 of the selection plan tags the remaining kinds, and each then gets its
    entry through its label.
15. **A wall number in the 3D list changes on a project with more than one floor.** A user
    who knew a wall as "Wall 1" in the 3D view of the upper floor now reads "Wall 5" there,
    which is its name in the plan. Projects with one floor read as before.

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
4. **The outline said about 4 cycles; this plan has 25** (risk 9).
5. **The outline's fence for this slice names `core/commands/`, `core/scene/*-kind.ts`, and
   the delete, nudge, and drag code of `editor/`.** This plan also edits `core/elements/`,
   `core/model/paint.ts`, one line of `session/`, three context sites in `editor/commands/`
   and `editor/shell/`, and `tests/architecture/`.
6. **Cut.** The task of the slice names delete, nudge, and drag. Cut also dispatched
   `floor/delete-entities`, so it moves too, and it removes only what it copied
   (decision 11).
7. **A required registry parameter on `registerAllProjectCommands`** changes nine call sites
   (decision 17). A default would change one.
8. **Issue #1355 asks that the coverage thresholds pass, and there is no threshold.**
   `vite.config.ts` has no `thresholds` block, and no CI job runs coverage. This plan reads
   the coverage rows by hand in cycle 16 and leaves the rest to `pnpm green:proof`
   (decision 21). Whether the three files get a threshold of their own is open for the owner.
9. **The exclusions were not needed for the reason they give.** The comment in
   `use-plan-hover.ts` says that jsdom has no 2D canvas. None of the three hooks draws. All
   three already have unit tests that run under jsdom with a canvas stand-in, and a coverage
   run of `editor/plan` on 2026-12-13 showed one uncovered line in `use-plan-hover.ts`, about
   half of `use-selection-keyboard.ts` covered, and about three fifths of
   `use-selection-move.ts`. So the work of owner decision 4 is mostly cases for branches that
   have none, and the two moves are small.
10. **The earlier cycles of this pull request already had unit tests as their RED.** The
    cycles that are now 17 to 22 named hook tests under jsdom, and only the journeys were
    end-to-end. Owner decision 4 therefore changed where their cases live (on the functions of
    cycles 14 and 15) and what holds them (`pnpm green:proof`, once the files count), and it
    found one gap: the `it.each` of `use-selection-move.test.ts` that says a selected stack,
    stair, and porch cannot be moved was in no cycle. Cycle 22 now replaces it.
11. **Owner decision 5 reverses a case that the selection plan pinned.** Cycle 17 of that
    plan states "A position whose id has no label keeps the id as its label, as today", and
    `use-scene-proxies.test.tsx` holds the case. Cycle 25 of this plan replaces it. The same
    plan says in its cycle 27 that the floor group "is skipped as today", which was
    not so. The records of this pull request add a note to both lines.
12. **Owner decision 6 changes a signature that ADR-0066 names.** The hook
    `useSceneProxies(graph, kinds)` becomes `useSceneProxies(kinds)` (decision 22). The records
    add a note to ADR-0066.
13. **The fence of the editor lane grows past the editor.** Owner decisions 4 to 6 add
    `vite.config.ts`, which is a shared config file, and three files of `bridge/react/`, one
    of which (`live-scene-view.tsx`) is itself not counted toward coverage. The fence names
    each of them and the one edit allowed.
