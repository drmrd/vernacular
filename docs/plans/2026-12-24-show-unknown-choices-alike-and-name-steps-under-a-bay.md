# Show Unknown Choices Alike and Name Steps Under a Bay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs the green proofs.

**Goal:** Every list shows a stored choice that it does not know as "Unknown (<stored id>)". When an edit makes a bay window, a wall, or a chimney run into porch steps that stand there already, the app says so at once.

**Architecture:** Three lists drop their own text and use the `UnknownOption` that the others use. For the message, one core function compares two projects and names the part of the house that standing steps newly meet. One listener on the editor session calls it after each edit, and one render-nothing layer in the shell turns the answer into a toast. No tool, field, or paste calls it.

**Tech Stack:** TypeScript, Vitest, React. No engine change, no schema change, no new dependency.

**Design:** ADR-0328 decision 10, ADR-0304 decision 7, and ADR-0302 decision 11 for the wording. ADR-0333 decision 9 for the message. Section 3.4 of `docs/specs/2026-12-11-porch-views.md` and section 9 of `docs/specs/2026-12-18-command-layer.md` (`fromHistory`) already describe the result, so no cycle changes a document.

## Global Constraints

- `core/` imports no React and no Three.js. `session/` imports no React and uses no DOM global.
- Nothing is stored until the user picks. The message changes no project and refuses no edit.
- ESLint: 40-line functions, 300-line files, 3 parameters, no magic numbers. `createEditorSession` has 40 lines now, so it may not grow.
- The green proof fails on a changed line that the RED tests do not hold. Moving other lines belongs in the `refactor:` commit.
- No em-dashes in new text; US spelling; invented test buildings only.
- Commit by hand as the lane brief says, with no trailers. Never `git stash`. `refactor:` commits never edit test bodies.
- No new decision record. The four above cover the work.

## Decisions and their defaults

| Question                                                 | Default taken                                                                                                                                                         |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Other lists with a text of their own                     | One: "Base floor" of a chimney shows "Floor not found", first and disabled. It becomes "Unknown (<floor id>)" after the floors, because the ruling says every list.   |
| "Unavailable image" in the texture choices               | Stays. These are radio buttons for picture files, the file is what is missing, and the id is a hash of 64 characters.                                                 |
| "Custom size" of a brick, "Inherit (modern)" of a period | Stay. The first is a typed size and the second names what is inherited. Neither is a stored choice that the list lacks.                                               |
| A stored `unknown` period on a floor or a room           | Still reads "Not set", last in the list. The registry knows it, and ADR-0328 lets a known choice that is left out keep its name.                                      |
| "Drawn as wood" under a porch material                   | Stays. It says what is drawn, not what is stored.                                                                                                                     |
| Words of the message                                     | "The porch steps now run into a bay window.", with `HOUSE_SOLID_NAMES` ("a bay window", "a wall of the house", "a chimney"), the names that the porch inspector uses. |
| Which edits count                                        | Every edit that starts a meeting, also a new grade or porch outline. One rule needs no list of commands.                                                              |
| New steps, or a new porch, in the way                    | No message. The steps did not stand there before, and the step rules and the inspector handle them.                                                                   |
| What "starts" means                                      | A flight meets a solid (by id) that it did not meet before. A second bay in the same steps gives the message again.                                                   |
| Several meetings from one edit                           | One message: a bay before a chimney before a wall, as `solidToName` orders them.                                                                                      |
| Kind of toast                                            | `warning`, with the usual 4 seconds and one id, so a newer one replaces the older. The lasting sentence is in the porch inspector.                                    |
| A field that applies its value while typing (ADR-0294)   | The message comes when the edit of the field ends, as a drag gives it at the release. Both are open transactions.                                                     |

## Facts checked against the code (2026-12-29)

A prototype of Cycles 2 and 3 was built, run, and taken out again. It passed the typecheck and ESLint, and `session/editor-session`, `bridge/selection`, `tests/architecture`, and `editor/shell/editor-shell.test.tsx` passed but for the two session assertions named in Cycle 3.

- Every write reaches subscribers of the session as a `SessionChange`. `committed` is null while a transaction is open, so a drag is silent until its commit. Today an undo looks the same as an edit there.
- `recordRunStep` (`editor/plan/key-run.ts`), behind the arrow keys on handles and R on a chimney, calls `session.undo()` and commits the whole run again on each press. A listener that compares after every notification would repeat the message on each press. Comparing once in a microtask sees only the state before and after the press.
- A command replaces whole top-level slices, so `committedSnapshot` (`session/editor-session/committed-snapshot.ts`) keeps the project as it was. The live `Project` object may not be kept or used as a memo key.
- `solidMetByFlight` returns only the one solid to name. Called with one solid in the context, it answers for that solid.
- A paste sends one command, `pasteEntities(floorId, entities)` (`floor/paste-entities`, sent from `editor/plan/selection-key-actions.ts`). It carries the copied walls and the bays on them together, all under new ids. The clipboard holds walls, openings, dimensions, and bays, so a porch cannot be pasted. No production code in `editor/` or `app/` calls `session.transact`.
- `setBay`, `moveBay`, and `setBayType` keep the id of the bay. No wall command splits a stored wall.
- One comparison takes about 1 ms on the test house, with cold caches.
- The toasts of the shell are drawn by `ToastRegion`. The precedent for the layer is `RemovedFloorFollower` in `editor/shell/shell-providers.tsx`.

## Review Focus

1. A run of key presses that keeps a meeting gives one message, not one for each press (Cycle 3).
2. After an undo the comparison starts from the project after the undo, so the same edit made again gives the message again (Cycle 3).
3. Steps that already meet a bay and now also meet a chimney give the message for the chimney (Cycle 2).
4. An undo or a redo that is the first change after the shell mounts gives no message (Cycle 3).
5. A stored `unknown` period still reads "Not set" and not "Unknown (unknown)" (Cycle 1).

---

### Cycle 1: Every list shows a choice it does not know as "Unknown (<id>)" (tdd)

- **Behavior:** the selects "Project period", "Floor period", "Period" of a room, "Deck material", "Material" of a flight, and "Base floor" of a chimney show a stored id that they do not hold as `Unknown (<id>)`, selected, last in the list. Nothing is stored until the user picks. After a pick the option is gone, and an undo brings it back.
- **Test files, with the assertions to change (all in the RED step):**
  - `editor/metadata/period-field.test.tsx`: lines with `(not listed)`. `modern` and `constructor` read `Unknown (modern)` and `Unknown (constructor)`, last. The case of a stored `UNSET_PERIOD` override stays as it is.
  - `editor/plan/room-period-editor.test.tsx`: `Unknown (modern)`, and the test title loses "marked as not listed".
  - `editor/shell/period-section.test.tsx`: `Unknown (modern)` and `Unknown (stone-age)`.
  - `editor/plan/unknown-choices.test.tsx`: the period row shows `Unknown (period-from-a-plugin)`, and the pattern of `unknownOptions` becomes `/^Unknown \(/`.
  - `editor/elements/porch/porch-inspector-materials.test.tsx`: `UNKNOWN_OPTION` is `Unknown (invented-material)`, and the expected list has the registry first and this option last.
  - `editor/elements/chimney/chimney-inspector.test.tsx`: the test of "Floor not found" expects `Unknown (gone)` as the last option, enabled and selected, with nothing to undo before the pick. The pick of "Ground" and the undo stay.
- **Stories to change in the same step:** `editor/metadata/period-field.stories.tsx` (`NotListed` becomes `UnknownPeriod`, text `Unknown (modern)`), `editor/elements/porch/porch-material-field.stories.tsx` (`Unknown (made-up)`, last), `editor/elements/porch/porch-deck-fields.stories.tsx` (`Unknown (made-up)`).
- **Implementer may touch:** `editor/metadata/period-field.tsx`, `editor/elements/porch/porch-material-field.tsx`, `editor/elements/chimney/chimney-inspector.tsx`.
- **Public signatures:** none change. The shared option is:

  ```tsx
  // editor/design-system: nothing when `known`, else <option value={value}>{label ?? `Unknown (${value})`}</option>
  export function UnknownOption(props: {
    value: string
    known: boolean
    label?: string | undefined
  }): ReactElement | null
  ```

- **RED cases beyond the changed texts:**
  - a porch without `deckMaterial` lists Wood, Masonry, Stone and no other option, and shows Wood;
  - an unknown porch material keeps the description "Drawn as wood", and a known or absent one has none;
  - a chimney whose base floor exists lists the floors and no other option.
- **GREEN approach:**
  - `PeriodSelect` renders the offered options and then `<UnknownOption value={period} known={offered.some(({ value }) => value === period)} label={...} />`. The label is `periodName(period)` when `getEntry(builtinPeriods, period)` finds an entry, else undefined. `storedOption` goes.
  - `PorchMaterialField` takes `const shown = material ?? porchMaterialFor(material).id` and `const known = porchMaterialFor(shown).id === shown`. `unknownIdOf` and `materialOptions` go, with their comment. The registry entries are plain options, then `<UnknownOption value={shown} known={known} />`.
  - `BaseFloorField` renders the floors and then `<UnknownOption value={chimney.baseFloorId} known={floors.some(({ id }) => id === chimney.baseFloorId)} />`. `choose` already ignores a pick of the stored id.
- **Check at the end:** `git grep -n -E "not listed\)|Unknown material|Floor not found" -- editor app e2e` finds only sentences that are not option texts.
- **Commits:** `test: expect every list to show a stored choice it does not know as "Unknown (<id>)"` / `fix: show a stored choice that a list does not know in the same words everywhere`
- [ ] RED, GREEN, BLUE

### Cycle 2: The part of the house that standing steps newly meet (tdd, hard)

- **Behavior:** `houseSolidNewlyMetBySteps(before, after)` returns the solid that a flight of `after` meets and the same flight of `before` (same porch id and flight id) did not meet. With several it returns the one to name: a bay before a chimney before a wall. A flight that `before` does not hold does not count. With nothing new it returns undefined. It changes neither project.
- **Test file:** new `core/porch/house-newly-met-by-steps.test.ts`.
- **Implementer may touch:** new `core/porch/house-newly-met-by-steps.ts`, `core/index.ts`.
- **Public signatures:**

  ```ts
  // core/porch/house-newly-met-by-steps.ts, exported from core/index.ts
  export function houseSolidNewlyMetBySteps(before: Project, after: Project): HouseSolid | undefined

  // what exists: HouseSolid is { kind: 'bay' | 'wall' | 'chimney', id, footprint, bottom, top }
  ```

- **Fixtures, all present:** `house`, `twoStories`, `boxBay`, `flight`, `porchOf`, `onGrade`, `BESIDE`, `IN_FRONT`, `SIDE_STEPS` from `core/porch/flight-beside-house-test-support.ts`; `withPorch`, `EAST_STACK`, `WEST_STACK` from `core/commands/handlers/porch-steps-beside-house-test-support.ts`; `southBay`, `houseFloor`, `houseProject`, `houseWall`, `houseWalls` from `core/bay/bay-house-test-support.ts`. "The porch" below is `porchOf(BESIDE, [SIDE_STEPS])` on `house()`, clear of everything.
- **RED cases (the results were measured with the prototype):**
  - `southBay()` added: the bay, by kind and id;
  - `EAST_STACK` added: the chimney;
  - a wall `fence` from (2600, -3000) whose end moves from (2600, -2500) to (2600, -500), grade -900: the wall `fence`;
  - `southBay()` and `EAST_STACK` added in one edit: the bay. A fence and the stack in one edit: the chimney;
  - the bay is there before and after, and after it is 2600 wide: undefined. The same for a copy of the project, and for a bay that is taken away;
  - the bay is there before, and the stack is added: the chimney. The stack is there before, and the bay is added: the bay;
  - two bays of one kind: porch `porchOf(IN_FRONT, [flight('south', 3000)])`, `boxBay({ id: 'a', position: 4400, depth: 1500 })` before, and `boxBay({ id: 'b', position: 2500, depth: 1500 })` added: `b`;
  - a porch with `SIDE_STEPS` and `flight('west', 600, { id: 'west-steps' })`, `EAST_STACK` before, `WEST_STACK` added: `west-stack`, so the second flight counts;
  - `EAST_STACK` moves to the position of `WEST_STACK` beside that porch: `east-stack`, because the west steps did not meet it before;
  - the porch, steps included, is new in `after` beside a bay that stood there: undefined;
  - the steps are new on a porch that stood there with other steps, beside a bay: undefined;
  - a new porch with a flight of the same id as a standing one, in the way of a solid that the standing flight does not meet: undefined;
  - the porch on the upper floor of `twoStories`, and `southBay({ position: 5000 })` added on the ground floor: that bay;
  - projects with no porch, and porches with no steps: undefined;
  - both arguments are as they were after the call.
- **GREEN approach:** list the flights of each project with their floor and porch. For each flight of `after` with a partner in `before`, take the solids of `porchContextOf(project, floor)` for which `solidMetByFlight(porch, flight, { ...context, solids: [solid] })` is defined, for both projects. Keep those of `after` whose id is not among those of `before`, and give all of them to `solidToName`. Make the context for each flight, inside its loop: a project with no steps then costs nothing, and no early return is needed that a test could not hold. Leave `flight-beside-house.ts` as it is.
- **Commits:** `test: expect the part of the house that standing porch steps newly run into` / `feat: find the part of the house that standing porch steps newly run into`
- [ ] RED, GREEN, BLUE

### Cycle 3: The app says at once that steps now run into the house (tdd, hard)

- **Behavior:** after an edit that starts a meeting, a toast reads "The porch steps now run into a bay window." It comes once, whatever made the edit, and not for an open project, an undo, a redo, or a drag before its release.
- **Test files:**
  - changed `session/editor-session/editor-session-undo-redo-outcome.test.ts` and `session/editor-session/editor-session-revert.test.ts`;
  - new `editor/elements/porch/follow-steps-in-the-way.test.ts`;
  - new `editor/elements/porch/use-steps-in-the-way-toast.test.tsx`;
  - new `editor/shell/editor-shell-steps-in-the-way.test.tsx`.
- **Implementer may touch:** `session/editor-session/session-change.ts`, `session/editor-session/editor-session.ts`, `session/index.ts`, new `editor/elements/porch/follow-steps-in-the-way.ts`, new `editor/elements/porch/use-steps-in-the-way-toast.ts`, `editor/shell/shell-providers.tsx`.
- **Public signatures:**

  ```ts
  // session/editor-session/session-change.ts: SessionChange gains
  /** Present when an undo, a redo, or a revert made the change, and absent otherwise. */
  readonly fromHistory?: true

  // session/index.ts gains the export of what exists
  export function committedSnapshot(session: EditorSession): Project

  // editor/elements/porch/follow-steps-in-the-way.ts; returns the stop function
  export function followStepsInTheWay(
    session: EditorSession,
    onMet: (solid: HouseSolid) => void,
  ): () => void

  // editor/elements/porch/use-steps-in-the-way-toast.ts; needs EditorSessionProvider and NotificationProvider
  export function useStepsInTheWayToast(): void

  // for the tests, from editor/plan/key-run.ts, as it is
  export interface KeyRun { graphAfterRun?: SceneGraph | undefined }
  export function recordRunStep(session: EditorSession, run: KeyRun, command: ProjectCommand): DispatchOutcome
  ```

- **Fixtures:** those of Cycle 2 with `createEditorSession` from `session/testing`. `onMet` is called in a microtask, so each step of a test ends with `await act(async () => {})` or `await Promise.resolve()`, also before an assertion that nothing was said. The two session tests compare a whole `SessionChange`: the undo and the revert there gain `fromHistory: true`. The other tests that build or compare one need no change, because the field is optional.
- **RED cases, session:** an undo, a redo, and a revert give `fromHistory: true`. A dispatch, a `transact`, a step in an open transaction, and its commit have no such key (`not.toHaveProperty('fromHistory')`).
- **RED cases, `followStepsInTheWay`** (porch and steps as in Cycle 2, bay id from `southBay().id`):
  - each way to change a bay, as a table: `addBay`; `pasteEntities('ground', ...)` with what a paste holds, a copied host wall `houseWall('copy', (300, 300), (8300, 300))` and on it `southBay({ id: 'bay-copy', hostWallId: 'copy', position: 3000 })`; `addBay` with a second command inside `session.transact`, two commands in one step; `moveBay` from 6000 to 4000; `setBay` that takes the brackets off (`{ support: null }`). Each calls `onMet` once with the bay, and the paste names `bay-copy`. `setBayType` on a bay that already meets the steps calls it no more;
  - `addChimney(EAST_STACK)` and `moveWallEndpoint` of the fence give the chimney and the wall;
  - a session on a project whose steps already meet the bay: no call, not at the start and not after `setBay` with a width of 2600;
  - add the bay, undo, redo: one call in all;
  - history as the first change that the follower hears. In a session where the bay meets the steps, send `moveBay` to 6000 before `followStepsInTheWay` starts, then `undo`: no call. Send `addBay` and `undo` before the start, then `redo`: no call. Both bring the bay back into the steps, so only `fromHistory` keeps the follower quiet;
  - add the bay, move it to 6000, move it back to 4000: two calls. Move it there, undo, and move it there again: two calls;
  - a drag: `beginTransaction`, two `replace` calls that bring a stack from (5000, -380) to (2800, -380): no call, and after `commit` one. A spy on `session.getCommittedProject` counts no read during the steps of the drag. A `discard` gives no call;
  - a run of keys: `recordRunStep` with one `KeyRun` and `setChimney` to x 4000, 3000, 2900, 2800, 2700, with a wait after each: one call. An undo of the run gives none;
  - the stop function: none after it, also when it is called between a dispatch and the end of that turn.
- **RED cases, toast:** the text for each of the three kinds, with the role `status`. Two meetings one after the other leave one toast, the later one.
- **RED case, shell:** `renderEditorShell()` with the grade at -900, `addPorch('g', porchOf(BESIDE, [SIDE_STEPS]))`, and then `addChimney({ ...EAST_STACK, baseFloorId: 'g' })`: the status regions hold "The porch steps now run into a chimney." only after the last command. The test support draws a second `ToastRegion`, so the text is there twice: use a text of all regions, as `editor-shell-active-floor-removed.test.tsx` does.
- **GREEN approach:**
  - Session: `type ChangeOrigin = Pick<SessionChange, 'fromHistory'>` and `const FROM_HISTORY: ChangeOrigin = { fromHistory: true }` above `createEditorSession`. `announced(outcome, origin: ChangeOrigin = {})` spreads `origin` into the notification, `afterCommit(write, origin?)` passes it on, and undo, redo, and revert give `FROM_HISTORY`. The function stays at 40 lines this way.
  - Follower: keep `before = committedSnapshot(session)` and `hasNewStep = false`, which stays false until the follower hears a step that is not from the history. On a change with `committed !== null`, set `hasNewStep` when `fromHistory` is absent, and queue the comparison with `queueMicrotask`. The comparison takes the snapshot now, asks `houseSolidNewlyMetBySteps` only when there is a new step and the follower is not stopped, makes the snapshot the next `before`, and clears `hasNewStep`. A second comparison in the same turn finds no new step, so no guard against it is needed. A comment says why it waits for the end of the turn: `recordRunStep` takes its last step back and records it again.
  - Hook: an effect over `[session, warning]` returns the stop function. `warning(text, { id: 'steps-in-the-way' })`.
  - Shell: a render-nothing layer `StepsInTheWaySayer` beside `RemovedFloorFollower`. As a function inside `shell-providers.tsx` it needs no story and no entry in the story coverage list.
- **Commits:** `test: expect a message when an edit makes the house run into porch steps` / `feat: say at once when an edit makes the house run into porch steps`
- [ ] RED, GREEN, BLUE

---

## After the cycles

For the coordinator:

- **Story pictures.** No committed picture changes. Three stories change what they show and have no baseline on this branch yet, so their first baselines must come from the new text: `Editor/PeriodField` "Unknown Period" (was "Not Listed"), `Editor/Elements/PorchMaterialField` "Unknown Material", and `Editor/Elements/PorchDeckFields` "Unknown Deck Material". The stories of the chimney inspector all have a real base floor.
- **Scene pictures.** None should move, because no geometry changes.
- **Journey.** One browser journey: draw a porch with side steps, place a bay window beside it with the Bay window tool, read the message, undo, and place the bay again. A drag of the bay along its wall that shows the message only at the release can be the second half.
- Compare ADR-0333 decision 9, section 3.4 of the porch views spec, and section 9 of the command layer spec with the result, and add the three new files to the `sourceFiles` of ADR-0333.

## Left out

- Taking the message away when an undo ends the overlap. It fades after 4 seconds.
- A button in the message that selects the porch.
- A message for a door, a stair, or furniture in the way of steps.
- Two flights that meet at an inside corner of a porch (#1678).
