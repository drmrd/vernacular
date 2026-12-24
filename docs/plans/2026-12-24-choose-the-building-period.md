# Choose the Building Period Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit. A cycle marked "pin" is one `test:` commit that passes at once and touches no product code.

**Goal:** A user picks the building period of the project and of one floor in the inspector. A floor can follow the project. A new project starts with no period. A stored period that is not in the registry stays until the user picks another (issue #1702).

**Architecture:** The registry entry `unknown` gets the label "Not set" and stands for no period. `core/registries/periods.ts` gives the words for any stored period. Two small field components in `editor/metadata/` draw the select for a level with nothing above it (the project) and for a level that inherits (a floor, a room). A new inspector section holds the first two. The commands `setProjectPeriod` and `setFloorPeriod` exist and stay as they are.

**Tech Stack:** TypeScript, React, Vitest with Testing Library, Storybook, Playwright.

**Design:** `docs/knowledge/decisions/ADR-0304-no-chosen-period-is-stored-as-unknown-and-the-inspector-sets-the-period-of-the-project-and-of-a-floor.md`. Read it first; "decision N" below means its numbered decisions.

## Global Constraints

- No schema change, no new revision, no migration, no new command (decisions 3, 7, 9).
- `core/` imports no React and no Three.js. The words for a period live in `core/`, the selects in `editor/`.
- Every change of a period goes through `dispatch(command)`: one choice, one command, one undo step.
- The selects are controlled: they show the stored value and hold no state, so undo needs no key and no remount.
- Exact interface text: group and section label "Building period"; labels "Project period" and "Floor period"; the room select keeps its label "Period"; choices "Not set", "Inherit (Victorian)", "Victorian, c. 1837-1901", "modern (not listed)"; hint "Sets how new roofs and porches start. The ones already drawn stay as they are."
- Use `Field`, `SectionLabel`, and `Stack` from `editor/design-system`. No new CSS.
- Look up a period with `getEntry`, never by indexing `entries`, so that a stored `constructor` is an unregistered period like any other.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers.
- Leave `period: 'modern'` in the existing test fixtures. It now stands for an unregistered period. Only the files a cycle names change.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`).
- `refactor:` commits never edit test bodies. A test fix from review lands as `test:`.
- ADR number: only ADR-0304.

## What the code does today (checked 2026-12-24)

| Claim of the issue                                    | In the code                                                                                                                                                                  |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Porches, stairs, and other elements read the period   | Partly. `porchPlacement`, `floorStoryCover`, `use-place-built-roof.ts`, the roof and porch inspectors (change of shape), and `roof-gutter-group.tsx` read it. Stairs do not. |
| Nothing in the app sets the period                    | True for the project and a floor. A room has a "Period" select, which changes only its tag.                                                                                  |
| A new project is stored as `modern`, not registered   | True: `app/create-initial-project.ts`. All preset lookups fall back to `unknown`.                                                                                            |
| A new porch then has a shed roof on square columns    | True: the `unknown` porch preset.                                                                                                                                            |
| Not in the issue: an unregistered room period         | The room select shows "Inherit" for it, because no option matches. Cycle 7 corrects this.                                                                                    |
| Not in the issue: a project whose period is `unknown` | The rail subtitle would read "Unknown, Unknown". Cycle 2 corrects this before cycle 3 makes the value common.                                                                |

The inspector and the rail read the project again after every command, undo, and redo: `useSceneGraph` subscribes to the session, and the session derives a new graph object after each of them. A period edit needs no new subscription.

## Review Focus

1. An unregistered value is shown and selected at all three levels, and nothing writes the project until the user picks (cycles 4, 5, 7, 9).
2. "Inherit (...)" on a floor names the project's period, never the floor's own override (cycles 5, 6).
3. After a switch of the active floor, a choice lands on the new floor only (cycle 6).
4. The rail and the room tag show nothing for `unknown`, and what they show for a registered period does not change (cycle 2).

---

### Cycle 1: The words for a period

- **Behavior:** `periodName` and `periodLabel` give the text for any stored period. The entry `unknown` is named "Not set" and has no range (decision 1).
- **Test files:** `core/registries/periods.test.ts`, `core/index.test.ts`.
- **Implementer may touch:** `core/registries/periods.ts`, `core/index.ts`.
- **Public signatures** (all exported from `core`; `Period.approximateRange` becomes optional):

```ts
/** The period of a project, floor, or room for which none is given. */
export const UNSET_PERIOD: PeriodId // 'unknown'
/** The display name of a period, or the stored id itself when the registry does not list it. */
export function periodName(period: PeriodId): string
/** The display name and the years, such as "Victorian, c. 1837-1901". */
export function periodLabel(period: PeriodId): string
```

- **RED cases:**
  - `UNSET_PERIOD` is `'unknown'` and is an entry of `builtinPeriods`.
  - `periodName`: `victorian` gives "Victorian"; `early-republic` gives "Early Republic"; `unknown` gives "Not set"; `modern` gives "modern"; `constructor` gives "constructor".
  - `periodLabel`: `victorian` gives "Victorian, c. 1837-1901"; `contemporary` gives "Contemporary, c. 1970-present"; `unknown` gives "Not set"; `modern` gives "modern"; `constructor` gives "constructor".
  - Every entry of `builtinPeriods` other than `unknown` has a range, and `unknown` has none.
  - The barrel test expects the two functions.
- **Fixtures to change in the same RED step:** the case "includes the explicit unknown period for houses of uncertain date" in `core/registries/periods.test.ts` expects "Unknown"; it now expects "Not set". No other test reads that label.
- **GREEN approach:** edit the one registry entry, make the field optional, add the constant and the two functions over `getEntry`. The entry's id comes from the constant. `PERIOD_REGISTRY_VERSION` stays 1: no id changed.
- **Commits:** `test: name a period and its years, and call the unknown period not set` / `feat: name a period and its years, and call the unknown period not set`
- [ ] RED, GREEN, BLUE

### Cycle 2: A period that is not set shows no subtitle and no tag

- **Behavior:** the rail shows the subtitle under the project name only for a registered period other than `unknown`. The tags at the top of the room inspector follow the same rule.
- **Test files:** new `editor/shell/tool-rail-period.test.tsx` (`tool-rail.test.tsx` is near the line limit; take its `renderRail` providers as the model), `editor/elements/room/room-inspector.test.tsx`.
- **Implementer may touch:** `editor/shell/tool-rail.tsx`, `editor/elements/room/room-inspector.tsx`, `core/registries/periods.ts` and `core/index.ts` if both need one shared predicate.
- **Public signatures:** none new for the tests. They render `<ToolRail />` and the room editor as the existing tests do. The subtitle has the class `project-identity__period`; a room tag is a `listitem`.
- **RED cases:**
  - Rail, project period `unknown`: no element with the subtitle class, and no text "Not set" or "Unknown".
  - Rail, `constructor`: no subtitle. Rail, `modern`: no subtitle (passes today, keep it).
  - Rail, `victorian`: "Victorian, c. 1837-1901" (passes today, keep it). After `act(() => session.dispatch(setProjectPeriod('edwardian')))` it reads "Edwardian, c. 1901-1918", and after `session.undo()` the first text is back.
  - Room with `periodOverride: 'unknown'` and a style: the tags are the style alone. With `periodOverride: 'unknown'` and no style: no `listitem`.
- **Fixtures:** none.
- **GREEN approach:** replace the body of `railPeriodLabel` with the lookup and `periodLabel`. In the room inspector, pass `undefined` as `periodName` for an unset period.
- **Commits:** `test: expect no period subtitle or room tag while no period is set` / `fix: show no period subtitle or room tag while no period is set`
- [ ] RED, GREEN, BLUE

### Cycle 3: A new project starts with no period

- **Behavior:** `createInitialProject()` stores `UNSET_PERIOD` (decision 2).
- **Test file:** new `app/create-initial-project.test.ts`.
- **Implementer may touch:** `app/create-initial-project.ts`.
- **Public signature:** `createInitialProject(): Project` (exists).
- **RED cases:**
  - `meta.period` is `UNSET_PERIOD`, and `getEntry(builtinPeriods, project.meta.period)` is defined.
  - The one floor has no `periodOverride` key, and `resolvePeriod(project, floor.id)` is `UNSET_PERIOD`.
- **Fixtures:** none. `src/e2e-storage-hook.ts` and `src/e2e-storage-recovery-copies.ts` keep `modern`: they plant files as earlier versions wrote them.
- **GREEN approach:** one value.
- **Commits:** `test: expect a new project to start with no period set` / `fix: start a new project with no period set instead of an unregistered one`
- [ ] RED, GREEN, BLUE

### Cycle 4: A select for a period with nothing above it

- **Behavior:** `PeriodField` shows the stored period and offers "Not set" first and then the dated periods in registry order, each with its years. An unregistered value is one more option at the end (decisions 6, 7).
- **Test files:** new `editor/metadata/period-field.test.tsx`; new story `editor/metadata/period-field.stories.tsx` (title `Editor/PeriodField`), which the story-coverage guard asks for in the same cycle.
- **Implementer may touch:** new `editor/metadata/period-field.tsx`.
- **Public signature:**

```ts
export interface PeriodFieldProps {
  inputId: string
  label: string
  /** The stored period. A period that the registry does not list shows as it is stored. */
  period: PeriodId
  hint?: string
  onPick: (period: PeriodId) => void
}
export function PeriodField(props: PeriodFieldProps): ReactElement
```

- **RED cases:**
  - With `victorian`: the select found by its label has the value `victorian`. The option texts are, in order, "Not set", then `periodLabel` of `colonial`, `early-republic`, `antebellum`, `victorian`, `edwardian`, `interwar`, `postwar`, `contemporary`. No option reads "(not listed)".
  - With `unknown`: the selected option is "Not set".
  - With `modern`: the value is `modern`, the selected option is the last one and reads "modern (not listed)", and the other nine stand as before. The same for `constructor`. Rendering calls `onPick` zero times.
  - Picking "Edwardian, c. 1901-1918" calls `onPick` once with `edwardian`. Picking "Not set" calls it once with `UNSET_PERIOD`.
  - Rendered again with `edwardian` after `modern`: the "(not listed)" option is gone.
  - With a hint: the select has it as its accessible description. Without one: no description.
  - Stories `Registered` (`victorian`, with the hint) and `NotListed` (`modern`), both with the decorator `atInspectorContentWidth` and `expectPanelNotToScrollSideways` in the play function.
- **Fixtures:** none.
- **GREEN approach:** a private select component that takes the leading options and the stored value, so cycle 5 can reuse it. `Field` puts `aria-describedby` on its direct child, so that child must be the `<select>` or pass the attribute on to it.
- **Commits:** `test: pick a period from a select that keeps a period the registry does not list` / `feat: pick a period from a select that keeps a period the registry does not list`
- [ ] RED, GREEN, BLUE

### Cycle 5: A select for a period that can be inherited

- **Behavior:** `PeriodOverrideField` is the same select with "Inherit (...)" as its first choice, which names the period that applies without an override (decision 5).
- **Test files:** `editor/metadata/period-field.test.tsx`, `editor/metadata/period-field.stories.tsx` (story `Inherited`).
- **Implementer may touch:** `editor/metadata/period-field.tsx`.
- **Public signature:**

```ts
export interface PeriodOverrideFieldProps {
  inputId: string
  label: string
  /** The period stored at this level, or undefined while it inherits. */
  override: PeriodId | undefined
  /** The period that applies at this level while it has none of its own. */
  inherited: PeriodId
  onPick: (period: PeriodId | undefined) => void
}
export function PeriodOverrideField(props: PeriodOverrideFieldProps): ReactElement
```

- **RED cases:**
  - No override, inherited `victorian`: the selected option is the first and reads "Inherit (Victorian)". The second reads "Not set", then the eight dated periods.
  - Inherited `unknown`: "Inherit (Not set)". Inherited `modern`: "Inherit (modern)", and no "(not listed)" option, because the override itself is absent.
  - Override `edwardian`, inherited `victorian`: the value is `edwardian`, and the first option still reads "Inherit (Victorian)".
  - Override `modern`: selected, last, "modern (not listed)".
  - Picking a dated period calls `onPick` once with its id; "Not set" gives `UNSET_PERIOD`; "Inherit (Victorian)" gives `undefined`.
- **Fixtures:** none.
- **GREEN approach:** the shared select with one more leading option, whose value is `''` as in `RoomPeriodEditor`.
- **Commits:** `test: let a period select inherit and name the period it inherits` / `feat: let a period select inherit and name the period it inherits`
- [ ] RED, GREEN, BLUE

### Cycle 6: The inspector sets the period of the project and of the active floor

- **Behavior:** decisions 4, 8, and 9. With nothing selected, the group "Building period" stands between "Floor heights" and the hint. "Project period" dispatches `setProjectPeriod`, and "Floor period" dispatches `setFloorPeriod` for the active floor.
- **Test files:** new `editor/shell/period-section.test.tsx` (through `renderInspectorOn` in `editor/shell/inspector-test-support.tsx`, which gives `session`, `selection`, and `activeFloor`); new story `editor/shell/period-section.stories.tsx` (title `Editor/PeriodSection`).
- **Implementer may touch:** new `editor/shell/period-section.tsx`; `editor/shell/inspector.tsx` (`NothingSelectedContent` only).
- **Public signature:**

```ts
export interface PeriodSectionProps {
  project: Readonly<Project>
  /** The active floor, or undefined in a project with no floors. */
  floor: Floor | undefined
  dispatch: (command: ProjectCommand) => void
}
export function PeriodSection(props: PeriodSectionProps): ReactElement
```

- **RED cases:** a Victorian project with floors `g` and `u`, `g` active, unless a case says otherwise.
  - The group "Building period" follows the group "Floor heights" and precedes the hint, on an empty plan and on a plan with a wall. It is gone while an element is selected and comes back after.
  - A project with no floors shows "Project period" and no "Floor period".
  - "Project period" shows `victorian` and has the hint as its description. Picking Interwar stores `meta.period` `interwar` and leaves every floor without a `periodOverride` key. "Floor period" then reads "Inherit (Interwar)". One undo restores `victorian` in the project and in both selects, and `session.canUndo()` is false.
  - Picking Edwardian in "Floor period" stores it on `g` alone and leaves `meta.period`. "Project period" still shows `victorian`. One undo removes the `periodOverride` key, and `canUndo()` is false.
  - With an override on `g`, picking "Inherit (Victorian)" removes the key. One undo brings the override back.
  - Overrides `edwardian` on `g` and none on `u`: switching the active floor to `u` shows "Inherit (Victorian)", and a choice there lands on `u` alone.
  - A project stored as `modern` with an override `stone-age` on `g` shows both as "(not listed)", and rendering leaves `session.getProject()` equal to its copy and `canUndo()` false. Picking Victorian for the project removes its "(not listed)" option; undo brings back the option and the value.
  - Picking a period in a project that holds a porch and a roof leaves both equal to what they were.
  - Stories `FloorInherits` and `FloorWithItsOwnPeriod`, with `atInspectorContentWidth` and `expectPanelNotToScrollSideways`.
- **Fixtures to change in the same RED step:** `editor/shell/inspector.stories.tsx` builds its project with `modern`; change it to `victorian`, so the catalog does not show an unlisted period. Run the other suites of `editor/shell` and `app`: none looks up a select by role or a label that contains "period" today, so none should change.
- **GREEN approach:** copy the frame of `FloorHeightsSection` (`role="group"` with the section name, `Stack gap="space-2"`, `SectionLabel`). `inputId` values: `project-period` and `floor-period-${floor.id}`.
- **Commits:** `test: set the period of the project and of the active floor in the inspector` / `feat: set the period of the project and of the active floor in the inspector`
- [ ] RED, GREEN, BLUE

### Cycle 7: The room period says what it inherits and keeps an unlisted period

- **Behavior:** `RoomPeriodEditor` uses `PeriodOverrideField`. "Inherit" names the effective period of the floor of the room, and an unregistered override shows as stored (decisions 5, 6, 7).
- **Test files:** `editor/plan/room-period-editor.test.tsx`, `editor/elements/room/room-inspector.test.tsx`.
- **Implementer may touch:** `editor/plan/room-period-editor.tsx`, `editor/elements/room/room-inspector.tsx`.
- **Public signature:** `RoomPeriodEditorProps` gains the required `inherited: PeriodId`; `target`, `period`, and `dispatch` stay. The label stays "Period" and the input id stays `room-period-${target.roomId}`.
- **RED cases:**
  - Editor, no period, inherited `edwardian`: the first option is selected and reads "Inherit (Edwardian)".
  - Editor, period `modern`: the value is `modern` and the option reads "modern (not listed)".
  - Editor: the two dispatch cases that exist still pass.
  - Room inspector: a Victorian project whose floor has the override `edwardian` gives "Inherit (Edwardian)"; without the floor override it gives "Inherit (Victorian)".
- **Fixtures to change in the same RED step:** in `room-period-editor.test.tsx`, pass `inherited` in `renderEditor`, expect "Inherit (Victorian)" in place of "Inherit", and find the options by "Victorian, c. 1837-1901" and "Edwardian, c. 1901-1918". In `room-period-editor.stories.tsx`, add `inherited` to the args. `RoomInspector` is the only caller in product code.
- **GREEN approach:** the editor becomes a thin wrapper that dispatches `setRoomPeriod(target, period)`. The inspector passes `resolvePeriod(project, roomNode.floorId)`, with no room id, so the room's own override stays out of it.
- **Commits:** `test: name the period a room inherits and keep a room period that is not listed` / `feat: name the period a room inherits and keep a room period that is not listed`
- [ ] RED, GREEN, BLUE

### Cycle 8 (pin): The porch and the roof drawn next take the chosen period

- **Behavior:** the second "Done when" of the issue, from the select to the placed element.
- **Test file:** new `tests/cross-layer/building-period.test.tsx`. It renders the inspector with `renderInspectorOn` over a project whose floor has the walls of `storyWalls()` (`core/porch/porch-story-test-support.ts`), and calls `porchPlacement(session.getProject(), floorId, corners)` and `floorStoryCover(session.getProject(), floorId)`, the functions behind the Porch tool and the Roof tool.
- **Cases:** corners of a rectangle against the front wall, x from 1000 to 7000, y from `FRONT_FACE_Y_MM` to -2500.
  - Project `unknown`: the porch has square supports, and the roof pitch is 0.2.
  - After picking Victorian in "Project period": round supports, a hipped roof (every open edge has the roof edge `eave`), pitch 0.25. The porch placed before with `addPorch` equals its copy.
  - After picking Interwar in "Floor period" as well: square supports, and the roof of `floorStoryCover` has the pitch 0.4 and the overhang 600.
  - After picking "Inherit (Victorian)" again: round supports.
- **Commit:** `test: draw a porch and a roof in the period picked in the inspector`
- [ ] Pin

### Cycle 9 (pin): A file with an unlisted period keeps it through open and save

- **Behavior:** the third "Done when" of the issue, at the level of the stored file.
- **Test file:** new `tests/format/unlisted-periods.test.ts`, with the store and the decoding of `tests/format/cleared-fields.test.ts` as the model.
- **Cases:** a stored document with `meta.period` `modern`, a floor override `stone-age`, and a room record override `gilded`.
  - Open, rename the project with `renameProject`, save: the three values are in the stored JSON as before.
  - Open, `setProjectPeriod('victorian')`, save: `meta.period` is `victorian`, and the other two are as before.
  - A project stored with `UNSET_PERIOD` opens and saves with `meta.period` `unknown`.
- **Commit:** `test: keep a period the registry does not list through open and save`
- [ ] Pin

---

## After the cycles (coordinator)

**Journey.** New `e2e/tests/journeys/choose-the-period-of-a-building.spec.ts`, with `set-the-heights-of-a-floor.spec.ts` (inspector and stored project) and `draw-a-porch.spec.ts` (two presses against the front wall) as models:

- [ ] A new project shows "Not set" in "Project period" and no subtitle in the rail. Draw the closed room. Pick Victorian. The rail reads "Victorian, c. 1837-1901", and "Floor period" reads "Inherit (Victorian)". Draw a porch. Its inspector shows round columns and the roof form Hip. The stored project holds `victorian`.
- [ ] Undo takes back the porch and then the period, one step each.
- [ ] Use `Ground` with a floor override of Interwar and a reload: both values come back.

**Panel width.** `e2e/tests/inspector-panel-width.spec.ts`, the test "holds the floor heights with nothing selected", already walks every control of the pane, so it covers the two selects. Run it, and add a check that both selects are on screen.

**Pictures expected to move:**

- Linux stories, changed: `editor-inspector--nothing-selected`, `editor-roomperiodeditor--default`, `editor-elements-roominspector--default` (the closed select now shows the years).
- Linux stories, new: `editor-periodfield--registered`, `editor-periodfield--not-listed`, `editor-periodfield--inherited`, `editor-periodsection--floor-inherits`, `editor-periodsection--floor-with-its-own-period`.
- Darwin home page: `e2e/tests/visual-regression.spec.ts-snapshots/home-chromium-darwin.png`, `home-firefox-darwin.png`, `home-webkit-darwin.png` (the new group is on screen in a new project; WebKit may not move, because headless WebKit does not render the shell).
- Expected not to move: `editor-projectidentity--*`, `editor-floorheightssection--*`, `editor-inspector--wall-selected`, and every scene picture. Explain any other file that moves before it is committed.

**Documents**, in one `docs:` commit after a `humanizer` pass:

- [ ] ADR-0046: a dated note that the label of `unknown` is "Not set" and that it means no period is given (ADR-0304).
- [ ] ADR-0264, section "The lookup": the building period stands under the heights of the active floor.
- [ ] `docs/specs/2026-12-04-roofs-and-porches.md` section 13: the table row "Contemporary, Unknown" becomes "Contemporary, Not set", with a sentence that names the two selects.
- [ ] `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, the ProjectMeta entry: the registry id `unknown` says that no period is given.
- [ ] ADR-0304 `sourceFiles`: add `editor/metadata/period-field.tsx` and `editor/shell/period-section.tsx`.

## Decisions taken with their default

1. "Not set" is the registered id `unknown` with a new label. There is no separate "Unknown" choice.
2. A new project starts with no period, not with Victorian.
3. Both controls are in the inspector with nothing selected, in one group under the floor heights.
4. The word for following is "Inherit (Victorian)", as the room select has it, and not "Follow the project".
5. Choices show their years in all three selects.
6. No migration rewrites `modern`. Projects made so far show "modern (not listed)" until the user picks.
7. The room select gets the same corrections, because it hides an unlisted period today.

## Left out

- Controls for the style of the project and of a floor. The commands exist, and nothing reads the values.
- Starting values by period for stairs, doors, windows, and chimneys.
- A check of the preset values against period sources.
