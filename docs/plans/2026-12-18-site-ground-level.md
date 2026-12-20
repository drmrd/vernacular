# Plan: set the ground level of the site in the editor (#1419)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. Every cycle ends with a
> `refactor:` commit, empty when the review finds nothing. One pull request.

Branch `feat/set-the-site-ground-level`, from `main` at e98dea8ab. Spec:
`docs/specs/2026-12-18-site-ground-level.md`. Prior rulings: ADR-0131 (the ground plane at the
grade datum), ADR-0138 (`Site.gradeElevation`, absent means 0), ADR-0048 (site metadata and its
commands), ADR-0108 (length rules live in core handlers), ADR-0155 (composing input), ADR-0111
(story coverage), ADR-0225 (the proof of a GREEN). No new ADR: the work changes no spec and no
decision. Related issues: #79 (the parent, porches), #1418 to #1424 (ground that varies along the
building; #1424 edits it in the editor and depends on this), #1450 (the command-layer
specification, written in parallel; this plan uses the present command code and adds only two
commands).

## Goal

The Site panel of the tool rail has a "Ground level" field in the units of the project, with a
note that it is measured from the level of floor zero. Enter and blur commit once; an untouched
field sends nothing; an empty commit clears the stored level. Each change is one undo step. A
level below floor zero moves the 3D ground plane down, gives a porch the height and step risers
the level asks for, and lets a chimney base reach the ground. The value reads back the same after
save and reload.

## Facts this plan rests on

Each was read on this branch at e98dea8ab.

- `core/model/site.ts`: `Site { latLong?, northBearing?, obstructions?, gradeElevation?, timezone? }`;
  `DEFAULT_GRADE_ELEVATION_MM = 0`; `resolveGradeElevation(site?)` returns
  `site?.gradeElevation ?? 0`. Both are exported from `core/index.ts`. The field is in schema 13
  and later (`add-site-grade-elevation`). No schema change.
- Every reader already exists and reads the resolved level: the scene graph's `gradeElevation`,
  `core/porch/porch-levels.ts` (`grade: gradeElevation - floor.elevation`),
  `core/porch/porch-steps.ts` (`riserCount` from `deckTop - grade`, 0 when the rise is not
  positive), `core/chimney/chimney-extent.ts` (the bottom is `min(base, grade)` when the base
  floor is the lowest), `core/scene/chimney-node-cache.ts`, `bridge/react/view-scene-graph.ts`
  (the underground filter), `engine/scene/ground-plane.ts`, and
  `engine/scene-view/framed-scene.ts`. `tests/cross-layer/porch-in-the-scene.test.ts` already has
  "rebuilds the porch on a site grade edit" on a hand-edited project.
- `core/commands/handlers/site-commands.ts` (133 lines) holds five site commands. Each creator
  returns `{ type, params, description }`; each handler reassigns the whole slice
  (`state.site = { ...state.site, ... }`), so inverse capture restores an absent site.
  `registerSiteCommands` is already called from `register-all-project-commands.ts`. Its test file
  builds a `Dispatcher` over a `CommandRegistry` and `createEmptyProject`.
- A clear command with no parameters has a precedent: `clearMainEntrance(): Command<Record<string, never>>`
  in `entrance-commands.ts`.
- `core/model/require-rule.ts` gives `RuleError` and `requireRule(holds, message)`.
  `core/units/length-bounds.ts` gives `MAX_LENGTH_MM = 100_000`. The dispatcher wraps a refused
  command as an `Error` whose `cause` is the `RuleError`.
- `editor/metadata/site-editor.tsx` (201 lines): `SiteEditor({ site, dispatch })` with private
  `useCommitOnBlur`, `LabeledNumberInput`, and `LabeledTextInput`. `editor/shell/tool-rail.tsx`
  renders it with `key={siteEditorKey(project.site)}` (a remount on every site change) and
  already computes `preferencesForUnits(project.meta.units)`. Other render sites:
  `site-editor.test.tsx`, `site-editor-composing.test.tsx`, `site-editor.stories.tsx` (title
  `Editor/SiteEditor`, story `Default`, with a committed Linux baseline). `editor-shell.test.tsx`
  and `editor/index.test.ts` reach it through the shell or the barrel and need no change.
- `editor/plan/length-field.tsx`: `LengthField({ inputId, label, valueMm, preferences, onCommitMm, notice? })`.
  Enter commits; blur commits only an edited text; a throw from `onCommitMm` shows
  `lengthRejectionMessage` in the hint and sets `aria-invalid="true"`; `notice` renders in the
  hint, which is the input's `aria-describedby`. Negative entries parse. An empty entry fails
  `parseLength` and shows "Enter a number, or a length such as 2.4 m or 8 ft 6 in." The internal
  `useLengthEntry(system, valueMm, onCommitMm)` already takes three parameters, the lint maximum.
- The default entry unit is meters in a metric project and feet in an imperial one.
  `formatEntryMagnitude(-600, 'm')` is `"-0.6"`.
- Lint limits: functions of 40 lines, files of 300 lines, three parameters, no magic numbers.

## Global constraints

- Work only in the worktree of this branch, `vernacular.wt/site-ground-level` beside the main
  clone. Never run `git stash`.
- Node v22 first on `PATH` for vitest and stryker.
- The `test-author` touches only the test, story, and fixture files its cycle names; the
  `implementer` touches only the implementation files its cycle names. If a cycle needs a file
  outside its list, stop and report.
- Invented test buildings only. US English. No em-dashes.
- Commit subjects describe the change, at most 100 characters, with no issue codes.

## Decisions this plan makes

1. Two commands in `site-commands.ts`, not a new file: the file stays under 300 lines with about
   35 more. If it would pass 300, the implementer moves the two grade commands to
   `core/commands/handlers/site-grade-commands.ts` and registers them from `registerSiteCommands`.
2. The rule is one `requireRule` call: `Number.isFinite(value) && Math.abs(value) <= MAX_LENGTH_MM`,
   with the sentence "The ground level must be a number within 100 m of floor zero."
3. Clear removes the key with a rest spread. With no site it assigns nothing, so a project with
   no site keeps none; a site with no stored level is replaced by an equal copy.
4. `LengthField` gains `onClear?: () => void`. With it, a committed empty or blank text calls
   `onClear` and not `onCommitMm`, shows the notice, and is not invalid. A throw from `onClear` is
   caught like one from `onCommitMm`. Without it, nothing changes. `useLengthEntry` moves to one
   options object to stay within three parameters.
5. The ground field is a private function in `site-editor.tsx`, so it needs no story of its own.
   It shows `resolveGradeElevation(site)`, takes its `inputId` from `useId()`, and passes the
   notice "Measured from the level of floor zero. Below it is negative."
6. `SiteEditor` takes a required `units: UnitSystem` and builds the preferences with
   `preferencesForUnits(units)`. The tool rail passes `project.meta.units`.

## Owner decisions

These follow the recommendation in each case until the owner rules otherwise. A different ruling
changes only the cycle named.

1. The 100 m bound beside the finite rule (cycle 2). If declined, the rule is finite only and
   the sentence becomes "The ground level must be a number."
2. An empty field clears, instead of a "Use floor zero" button (cycles 6 and 7).
3. A cleared field shows 0, since an absent level and 0 draw the same (cycle 7).
4. A short end-to-end journey here for the reload proof, instead of leaving it to #1424
   (cycle 10).

## Contract

```ts
// core/commands/handlers/site-commands.ts, exported from core/index.ts
export const SET_SITE_GRADE_ELEVATION = 'site/set-grade-elevation'
export const CLEAR_SITE_GRADE_ELEVATION = 'site/clear-grade-elevation'
export interface SetSiteGradeElevationParams {
  gradeElevation: number
}
export function setSiteGradeElevation(gradeElevation: number): Command<SetSiteGradeElevationParams> // description 'Set site ground level'
export function clearSiteGradeElevation(): Command<Record<string, never>> // 'Clear site ground level'

// editor/plan/length-field.tsx
export interface LengthFieldProps {
  // ...the present props
  /** Called instead of onCommitMm when the committed text is empty. */
  onClear?: () => void
}

// editor/metadata/site-editor.tsx
export interface SiteEditorProps {
  site: Site
  dispatch: (command: Command) => void
  units: UnitSystem
}
```

In the DOM: the field is a textbox with the accessible name "Ground level" inside the region
named "Site", and its accessible description contains "floor zero".

## Cycles

### Cycle 1: a command sets the ground level and one undo restores the site

Layer: core. Behavior: `setSiteGradeElevation(mm)` stores `site.gradeElevation` and keeps the
other site fields, and one undo restores the earlier site, an absent one included.

**Tests** (`core/commands/handlers/site-grade-elevation-commands.test.ts`, new, with a
`Dispatcher` over `registerSiteCommands` as `site-commands.test.ts` builds it): -900 on a project
with no site gives `{ gradeElevation: -900 }`; on a site with a north bearing and a timezone,
both stay; 0 and 1200 are stored as given; undo after a set on a project with no site leaves
`project.site` undefined; undo after a second set restores the first value; the creator's
`type` is `SET_SITE_GRADE_ELEVATION` and its params are `{ gradeElevation }`.

**Implementer.** `site-commands.ts` (the constant, the params type, the creator, the handler,
the registration) and `core/index.ts` (exports).

**Commits.** `test: pin the command that sets the ground level of the site`,
`feat: set the ground level of the site with a command`, then `refactor:` or
`refactor: mark the set ground level cycle blue`.

### Cycle 2: a ground level that is not a finite number within 100 m is refused

Layer: core. Behavior: `NaN`, `Infinity`, `-Infinity`, 100 001, and -100 001 each throw from
`dispatch` with a `RuleError` cause whose message is "The ground level must be a number within
100 m of floor zero.", and the project is the same object as before; 100 000 and -100 000 are
stored.

**Tests** (same file). **Implementer.** `site-commands.ts`.

**Commits.** `test: pin the rule for the ground level of the site`,
`feat: refuse a ground level that is not finite or is over 100 m from floor zero`, then the blue.

### Cycle 3: a command clears the ground level

Layer: core. Behavior: `clearSiteGradeElevation()` removes the key (the site has no own
property `gradeElevation`), keeps the other site fields, makes `resolveGradeElevation` return 0,
and one undo restores the stored level; on a project with no site it leaves `project.site`
undefined; on a site with no stored level the site stays equal to what it was.

**Tests** (same file). **Implementer.** `site-commands.ts`, `core/index.ts`.

**Commits.** `test: pin the command that clears the ground level of the site`,
`feat: clear the ground level of the site with a command`, then the blue.

### Cycle 4: the Site panel shows the ground level in the units of the project

Layer: editor. Behavior: `SiteEditor` with `units` shows a textbox named "Ground level" whose
value is the resolved level in the default entry unit: `{ gradeElevation: -600 }` reads `-0.6`
in metric, `{ gradeElevation: -609.6 }` reads `-2` in imperial, and an empty site reads `0`. Its
accessible description contains "floor zero".

**Tests** (`editor/metadata/site-editor-ground-level.test.tsx`, new; `render` with a `vi.fn()`
dispatch as `site-editor.test.tsx` does).

**Other files in the RED.** Pass `units="metric"` at every render of `SiteEditor` in
`site-editor.test.tsx`, `site-editor-composing.test.tsx`, and `site-editor.stories.tsx` (in
`args`). No assertion there changes.

**Implementer.** `editor/metadata/site-editor.tsx` (the `units` prop and the private field),
`editor/shell/tool-rail.tsx` (pass `project.meta.units`). If `site-editor.tsx` would pass 300
lines, move the existing private inputs, not the new field, to a non-exported module and stop to
report if a story gate fires.

**Commits.** `test: pin the ground level field of the site panel`,
`feat: show the ground level in the site panel in the project units`, then the blue.

### Cycle 5: an edited ground level commits once on Enter or blur

Layer: editor. Behavior: typing `-0.9` and pressing Enter dispatches exactly one
`setSiteGradeElevation(-900)` (compared with `toEqual`); typing and then blurring dispatches
one; Enter followed by blur dispatches one; tabbing through the field untouched dispatches
nothing; a dispatch that throws an `Error` with a `RuleError` cause keeps the typed text, sets
`aria-invalid="true"`, and shows the rule's sentence.

**Tests** (same file). **Implementer.** `site-editor.tsx`. This may pass on arrival if cycle 4's
GREEN wired the commit; then it is a pin and the cycle goes straight to the blue.

**Commits.** `test: pin when the ground level field commits`,
`feat: edit the site ground level in a length field that commits on Enter or blur`, then the blue.

### Cycle 6: a length field with a clear action clears on an empty commit

Layer: editor. Behavior: a `LengthField` given `onClear` calls it once, and never `onCommitMm`,
when the user empties the text and presses Enter, or empties it and blurs; the field is not
invalid and the hint shows the notice. Spaces alone count as empty. Without `onClear`, an empty
commit still shows "Enter a number, or a length such as 2.4 m or 8 ft 6 in." A throw from
`onClear` shows its sentence as a throw from `onCommitMm` does.

**Tests** (`editor/plan/length-field-clear.test.tsx`, new).

**Implementer.** `editor/plan/length-field.tsx` only (and the hook inside it, moved to an
options object).

**Commits.** `test: pin clearing a length field that offers a clear action`,
`feat: let a length field clear its value on an empty commit`, then the blue.

### Cycle 7: an emptied ground level field clears the stored level

Layer: editor. Behavior: emptying the "Ground level" field of a site with
`{ gradeElevation: -900 }` and pressing Enter dispatches exactly one `clearSiteGradeElevation()`
and no set command.

**Tests** (`site-editor-ground-level.test.tsx`). **Implementer.** `site-editor.tsx`.

**Commits.** `test: pin clearing the ground level from the site panel`,
`feat: clear the ground level of the site from the site panel`, then the blue.

### Cycle 8: the readers follow the commands (a pin)

Layer: cross-layer. Expected to pass on arrival: the readers exist. It is a `test:` commit and
a blue, with no GREEN. If an assertion fails, stop and report: a reader or a cache missed the
level, and the fix needs its own RED.

**Tests** (`tests/cross-layer/site-ground-level.test.ts`, new). An invented house: one floor at
elevation 0, a porch from `samplePorch()` with `deckDrop` 0, and a chimney on that floor, run
through a `Dispatcher` over `registerAllProjectCommands(registry, BUILTIN_ELEMENT_KINDS)` and
one `createSceneGraphDeriver()` reused across edits.

- After `setSiteGradeElevation(-900)`: the graph's `gradeElevation` is -900; the built scene's
  object that `isGroundPlane` picks sits at world y -900; `porchFlights(porch, porchLevels(...))`
  gives the front flight more risers than at 0 (at 0 it has none); the chimney node's `bottom`
  is -900.
- After `clearSiteGradeElevation()`: the graph's `gradeElevation` is 0, the flight has no risers,
  and the chimney `bottom` is 0.
- One undo after the set gives back the graph of the first project.
- Save and reopen: a project after the set, saved with a `DocumentStore` over
  `new FolderFiles(id, new InMemoryDirectory(), { durable: true })` as
  `storage/underlay-persistence.test.ts` does, reads back `site.gradeElevation` -900; after the
  clear, it reads back a site with no `gradeElevation` key.
- The porch's `aprons` and `piers` are empty at 0 and non-empty after the set; a second test with
  a cellar floor at -500 shows that floor in the whole-building view (`sceneGraphForBuilding`
  without underground floors) after the set and hides it again after the clear.

**Commits.** `test: pin the ground plane, porch steps, and chimney base to the ground level`,
then `refactor:` or `refactor: mark the ground level readers pin blue`.

### Cycle 9: a story shows the ground level field

Layer: editor (story). Behavior: `site-editor.stories.tsx` gains `GroundLevelBelowFloorZero`
(site `{ gradeElevation: -900 }`, metric) with a `play` that checks the field reads `-0.9` and
its description mentions floor zero. `Default` keeps its args plus `units`.

**Files.** `site-editor.stories.tsx` (test author). The Linux baselines of `Default` (it now
shows the new field) and the new story are refreshed with the `refresh-story-baselines.yml`
workflow on the pull request, or in the arm64 container; never commit a darwin story baseline.

**Commits.** `test: add the story of a ground level below floor zero`, then
`test(e2e): refresh the Linux baselines of the site panel stories` once they exist, then the
blue.

### Cycle 10: the ground level survives a reload (end to end)

Layer: e2e, exempt from the cycle audit. Behavior: in a new project, the user types `-0.9` in
"Ground level" in the region named "Site", presses Enter, waits for the save with
`editAndWaitForTheSave`, reloads, and reads `-0.9`; then empties the field, presses Enter, waits
for the save, reloads, and reads `0`.

**Files.** `e2e/tests/journeys/set-the-ground-level.spec.ts` (new, following
`opening-time-for-the-house.spec.ts`), and an entry in `e2e/journey-coverage.json` whose title is
the test title: `{ "id": "set-ground-level", "title": "sets the ground level of the site and reads it back after a reload", "status": "required" }`.
Run it on a fresh `pnpm build` on its own port.

**Commits.** `test(e2e): set the ground level of the site and read it back after a reload`.

## Review fixes

Review found three defects after the cycles, each fixed with a RED and a GREEN of its own, and
two gaps in the tests. A refactor or an empty marker follows each pair.

- Keep focus and the picked unit after a commit: `30c6d076c` (test), `f49e0b020` (fix). The tool
  rail key leaves out `gradeElevation`, so the site panel stays mounted when the level changes.
  The other site fields still lose focus after Enter, and a follow-up issue tracks it.
- A clear that leaves the length unchanged: `2dc11fae2` (test), `8aa845322` (fix). The field
  shows the stored value again instead of staying blank.
- The entry unit follows the project units: `fea74245c` (test), `a6230818f` (fix).
  `31bf2ce01` pins that a unit pick or a change of units clears a rejected entry and settles the
  edit.
- The readers pin covers the underground filter and the aprons and piers: `b8f4daa3c`.

## After the cycles

- `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`, then
  `pnpm rgb:audit` over the branch.
- `/review` before the pull request. The pull request closes #1419.
- Not in this work: the focus loss after Enter in the other site fields (timezone, location,
  bearing), caused by the remount key in the tool rail. The ground level field keeps focus after
  Enter (`f49e0b020`); a follow-up issue tracks the other fields.
