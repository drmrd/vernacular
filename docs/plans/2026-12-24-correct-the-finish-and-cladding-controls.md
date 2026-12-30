# Correct the Finish and Cladding Controls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs `green:proof`.

**Goal:** Correct five small faults in the joined work on finishes, claddings, and stone sills: fractions of an inch with no mark, a color refused over an old pattern size, a pattern list that moves, two button names, and the undo steps of a repeated press.

**Architecture:** Four cycles with product code and one test commit that pins what holds already. The length parser reads a bare fraction as inches when inches are assumed. The paint commands look for a stored entry with the same pattern and size in the whole paint map, not under one key. The room and roof sections put the pattern list first, and the line of text above it in the room section keeps one height. The two cladding buttons choose their name by whether the story has a cladding. No new command, no schema step, no new record.

**Tech Stack:** TypeScript, React, Vitest with Testing Library and user-event, Storybook and Playwright (after the cycles).

**Design:** The dated notes of 2026-12-27 in ADR-0319 (cycle 1), ADR-0296 (cycles 2 and 4), and ADR-0308 (cycle 3), and "How the user applies a cladding" in `docs/specs/2026-06-29-finishes-system.md`. All of them are committed with this plan, so no cycle edits a document.

## Global Constraints

- The base is `ee9109ecd` on `feat/clad-and-finish-surfaces-on-0-5-1`. Do not rewrite commits that are there, and do not push.
- `core/` imports no React and no Three.js. All changes of the project go through `dispatch(command)`.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers. `wall-finish-section-applies-to.test.tsx` (291), `room-finish-section.test.tsx` (297), and `roof-finish-section.test.tsx` (275) are near the limit, so new cases go into the new files that the cycles name.
- A test drives a control with the steps of a user or sends a command. It does not read a hook or a component's state.
- `green:proof` counts only the test files that the RED commit of a cycle changes. Each line that GREEN adds or rewrites must be run by one of those files.
- US spelling, no em-dashes, no names of other products, invented buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Commit with `git commit --no-verify` after eslint, prettier, typecheck, and commitlint by hand; never `git stash`. Node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`). Heavy commands go through `heavy.sh` with the sandbox off.
- `refactor:` commits do not edit test bodies. A test that comes out of a review lands as `test:`.

## Facts found in the code (checked at `ee9109ecd`)

1. `use-live-entry.ts` needs no change for cycle 1. A throwaway test ran the live field of a cladding with a parser that reads the fraction. Typed key by key with a pause after each key, `4 1/16` stored 101.6, 101.6, 101.6, 101.6, 127, and 103.1875 mm, showed no error on the way, and ended as one undo step. The same text without a pause stored 103.1875 mm.
2. The review says that a second press of "Apply to every story" records an undo step. It does not at this base. The dispatcher compares the content of each replaced slice (`core/commands/same-content.ts`, ADR-0282 and ADR-0319 decision 10), and a throwaway test got `{ status: 'unchanged' }` for the second `paint/set-entries`, also with a copied treatment. Cycle 5 is therefore a pin.
3. The refusal of cycle 2 is real: a color on one plane under a whole-roof slate with `scale` 0 is `rejected`.
4. The existing case "cannot be a bad size that only another surface holds" in `paint-pattern-size.test.ts` states the rule that cycle 2 replaces.
5. "Reset them" has the fault of "Use the story's cladding" too: on a story with no entry, the walls end bare. `wall-inspector-story.test.tsx` has such a case ("reset the cladding of a face that has since come to face a room").
6. In the roof section no finish group stands above the list, but the color picker does. It shows the matches of its search, and a row of recent colors when it is given any, so it changes height and pushes the list down. The section of the lettered wall faces has no pattern list.
7. In the room section the line of text under "Applies to" also moves the list. In the docked inspector (224 px of text width) "This room uses the finish of all rooms on this floor." takes two lines, and the other sentences take one. Measured in the built app of `ee9109ecd` at 1280 by 720, in Chromium, Firefox, and WebKit: the first pattern of a room moves the list up 14 px, "Same as all rooms" moves it down 14 px, and a change of scope moves it 14 px too when the number of lines changes. With the list only moved to its new place these 14 px stay. With `min-height: 2lh` on the line as well, the list does not move at a first pattern, "Plain color", "Same as all rooms", or a change of scope. The browser hides the movement at some scroll positions, so look at it with the line of text in view.

## Defaults taken

1. A bare fraction reads as the same text with an inch mark, so there is one rule for both. That includes `4.5 1/2`, which the parser takes with a mark today.
2. `- 4 1/2` with a space after the sign stays refused without a mark, as `- 4` is.
3. A blur on `4 1/` keeps the last value that was applied (ADR-0294 decision 4), and the field says that it cannot read the text.
4. An inherited size is one that some entry of the project holds for the same pattern. The handler does not work out which surface a key inherits from: that would repeat the lookup of walls, rooms, roofs, and porches in the command. The one thing it lets through that a stricter rule would refuse is a bad size typed on one surface that equals the bad size of the same pattern elsewhere in the file.
5. The roof section gets the pattern list first too, by fact 6, and so that all three sections with a pattern list have one order.
6. On a story with no cladding, the reset button reads "Remove the walls' own cladding".
7. The descriptions of the undo steps stay. No control shows them.
8. The line of text in the room section always has the height of two lines, so a one-line sentence has an empty line under it, also where the section is wide enough for one line. The hints of the wall section keep their own height.

## Review Focus

1. Cycle 1: `6'-8`, `5' 6`, and `4 1` stay unreadable with inches assumed. Adding an inch mark to every text that fails would read the first two.
2. Cycle 2: two entries with a bad size in one command do not make each other valid. The check reads the document as it was before the command.
3. Cycle 4: the name follows the stored entry of the story (`treatmentFor(story)`), not `story.hasCladding`, which is also true when only another wall is clad.

---

## The cycles

### Cycle 1: a fraction with no unit is read in inches

- **Behavior:** with inches assumed, `parseLength` reads a fraction with no unit, and a length field set to inches stores it.
- **Kind:** red-green-blue.
- **Test files:** `core/units/parse-length-bare-fraction.test.ts` (new), `editor/plan/length-field-bare-fraction.test.tsx` (new), `editor/paint/cladding-values-size.test.tsx` (one case).
- **Public signatures** (exist, unchanged):

  ```ts
  type AssumedUnit = 'mm' | 'cm' | 'm' | 'in' | 'ft'
  parseLength(input: string, options?: { assumeUnit?: AssumedUnit }): number // millimeters, throws when unreadable
  <LengthField inputId label valueMm preferences onCommitMm startUnits? liveEdit? />
  // startUnits: Record<'metric' | 'imperial', AssumedUnit>; preferences: DEFAULT_IMPERIAL_PREFERENCES
  LIVE_ENTRY_PAUSE_MS // editor/plan/use-live-entry.ts
  ```

  Support: `fieldOwner`, `renderOwnedField`, `installFakeClock`, `typingUser`, and `elapse` in `editor/plan/live-field-test-support.tsx`. `length-field-live-test-support.tsx` shows how they go together, but its field is metric, so build an imperial one with `startUnits={{ metric: 'mm', imperial: 'in' }}` in the new file.

- **RED cases, parser:**
  1. With `assumeUnit: 'in'`: `4 1/2` and `4-1/2` are 114.3, `1/2` is 12.7, `13 3/4` is 349.25, `4 1/16` is 103.1875, and the same with spaces around the text.
  2. A leading minus applies to the whole length: `-4 1/2` and `-4-1/2` are -114.3, `-1/2` is -12.7.
  3. Refused with inches assumed: `4 1`, `4 1/`, `1/`, `/2`, `4 1/0`, `1/0`, `--1/2`, `- 4 1/2`, `4 -1/2`, `4--1/2`, `1/-2`, `1/2/3`, `6'-8`, `5' 6`, `6'-8 1/2`.
  4. `4 1/2`, `4-1/2`, and `1/2` are refused with `ft`, `m`, `cm`, and `mm` assumed, and with no assumed unit.
  5. The mark still wins over the assumed unit: `4 1/2"` is 114.3 with `m` assumed.
- **RED cases, field** (imperial, inches chosen):
  1. Live, for each of `4 1/2`, `4-1/2`, and `1/2`: typed without a pause, then a pause. The field sent one value, 114.3, 114.3, or 12.7.
  2. Live, `4`, a pause, ` 1/2`, a pause: the values sent are 101.6 and 114.3, the field has no error, and Tab commits once. The same with Tab in place of the second pause.
  3. Live, `4`, a pause, ` 1/`, a pause: the values sent are 101.6 only, with no message and no `aria-invalid`. Then `2` and Enter: 114.3 is sent and the field shows `4.5`.
  4. Live, `4 1/2`, a pause, Escape: the owner has its value from before the edit.
  5. Without `liveEdit`: `4 1/2` and Enter calls `onCommitMm` once with 114.3. After a press on `ft`, `4 1/2` and Enter calls nothing and the field is marked invalid.
- **RED case, cladding** in `cladding-values-size.test.tsx`: clapboard in an imperial project, `4 1/2` typed into "Exposure" with the pause of `typeAndPause`, then the field is left. The stored size is 114.3, and one undo brings the old finish back.
- **Sweeps and fixtures in the same step:** none. `parse-length.test.ts`, `parse-length-hyphen.test.ts`, `parse-length-leading-point.test.ts`, `round-trip.test.ts`, and the `length-field-*.test.tsx` files stay green without an edit. Compare lengths with `toBeCloseTo`.
- **Implementer may touch:** `core/units/parse-length.ts`.
- **GREEN approach:** add a pattern for a bare fraction (an optional minus, an optional whole part with one space or hyphen, a numerator, a slash, a denominator). In `parseLength`, when inches are assumed and the text matches it, read the text with an inch mark added, so that `IMPERIAL_PATTERN` and `parseInchValueText` keep the only rules for a fraction and its sign. Other units fall through to the refusal of today. Correct the comments at `BARE_NUMBER` and `assumeUnit`, which speak of a bare number only.
- **Commits:** `test: read a fraction with no unit in a length field set to inches`, `fix: read a fraction with no unit as inches where inches are assumed`.
- [ ] RED, GREEN, BLUE

### Cycle 2: a copied pattern keeps its size

- **Behavior:** `paint/assign` and `paint/set-entries` accept a pattern size outside 1 mm to 100 m when an entry of the project already holds the same pattern at that size, under any key. Every other size out of range is refused.
- **Kind:** red-green-blue. Hard (stored data).
- **Test files:** `core/commands/handlers/paint-pattern-size.test.ts`, `core/commands/handlers/set-surface-entries.test.ts`, `core/commands/handlers/inherited-pattern-size.test.ts` (new).
- **Public signatures** (exist, unchanged):

  ```ts
  assignSurfaceTreatment(ref: SurfaceRef, treatment: SurfaceTreatment)
  setSurfaceEntries(changes: readonly { surface: SurfaceRef; treatment?: SurfaceTreatment }[], description: string)
  patternInColor(treatment: PatternFinish, color: Color): SurfaceTreatment // what a color chip sends
  patternTreatment(patternId: string, scale: number, colors: Color[]): SurfaceTreatment
  ```

  A refusal is `{ status: 'rejected' }` with the rule `length/positive` and the detail `{ label: 'Size', valueMm }`; `rejectionOfOutcome` reads it. `leftRoomSession` in `core/commands/testing/room-finish-fixtures.ts` gives a project with rooms.

- **RED cases:**
  1. `inherited-pattern-size.test.ts`, `paint/assign` with `patternInColor` of the inherited entry, at size 0 and at 100,001: one plane of a roof (`roof-plane` with an `edgeId`) under a whole-roof slate; an outdoor face (`exteriorRegionRef`) under the `story-exterior` entry of its story; the floor of a room, with and without a record, under the `floor` entry of its story. The new entry has the new color and the old size, the inherited entry is unchanged, there is one undo step, and undo brings the old document back.
  2. `paint-pattern-size.test.ts`: replace "cannot be a bad size that only another surface holds" by two cases. A bad size that another surface holds for the same pattern is taken. One that another surface holds for a different pattern is refused.
  3. Still refused with an inherited entry at size 0: -5 and 0.5 for the same pattern. The existing refusals on a project with no paint stay.
  4. `set-surface-entries.test.ts`: a story cladding at size 0 goes to two other stories in one command; a wall gets a copy; an entry removed in the same command still counts, in both orders of the two changes.
  5. `set-surface-entries.test.ts`: on a project with no paint, two changes with the same pattern at size 0 are refused together, and nothing is stored.
- **Sweeps and fixtures in the same step:** case 2 is the only expectation that changes. `rejects a pattern with a bad size and changes no entry` stays as it is, because no entry holds that size.
- **Implementer may touch:** `core/commands/handlers/paint-commands.ts`.
- **GREEN approach:** `requirePatternSize` takes the paint map of the document as it was before the command and returns when some entry is a pattern with the same `patternId` and `scale`; else it calls `assertPositiveLength`. Both handlers pass `state.paint`, never the map that `setSurfaceEntriesHandler` is building. Write the reason in the comment: a surface that shows an inherited pattern gets its own copy when one value changes.
- **Commits:** `test: keep the size of an inherited pattern when a surface gets its own copy`, `fix: accept a pattern size that the project already holds for the same pattern`.
- [ ] RED, GREEN, BLUE

### Cycle 3: the pattern list stays in place when a finish changes

- **Behavior:** in the Finish section of a room and of a roof, the pattern list is the first picker, as under Outside of a wall. In the room section the line of text above the list keeps the height of two lines. Choosing a color or a pattern, "Same as all rooms", and a change of scope move no choice of the list.
- **Kind:** red-green-blue.
- **Test files:** `editor/plan/room-finish-section-order.test.tsx` (new), `editor/elements/roof/roof-finish-section-order.test.tsx` (new), `editor/plan/finish-section.css.test.ts` (new).
- **Public signatures** (exist, unchanged): `renderSection({ room?, paint?, active?, sampled? })` in `editor/plan/room-finish-section-test-support.tsx`; `<RoofFinishSection roof treatmentFor recent dispatch />` inside a `SurfaceSelectionProvider`, as in `roof-finish-section.test.tsx`. Names on screen: groups "Applies to", "Surface", "Floor pattern", "Roofing", "Finish", "Image texture"; fields "Search colors"; radio buttons "Satin", "Plain color"; the text of the perceived color sample. New class name: `finish-section__hint--two-lines`, set beside `finish-section__hint`.
- **RED cases:**
  1. Room floor in a solid color, with a sample on the floor: "Surface", "Floor pattern", "Search colors", the sample, "Finish", "Image texture", in this order.
  2. Room floor in a pattern: the same order without "Finish". Also for "All rooms on this floor".
  3. Room ceiling in a solid color: no "Floor pattern", and "Surface", "Search colors", "Finish", "Image texture" in this order.
  4. Roof, whole roof in a pattern: "Applies to", "Roofing", "Search colors". One plane with its own finish: the same, with the button "Same as the roof" last.
  5. `finish-section.css.test.ts`, which reads the style file as `editor/plan/opening-inspector.css.test.ts` does: the rule `.finish-section__hint--two-lines` exists and sets `min-height: 2lh`, and the rule `.finish-section__hint` sets no `min-height`. jsdom has no line heights, so this and case 6 stand in for a measurement.
  6. In `room-finish-section-order.test.tsx`, the line of text has both classes in each state: a room that follows its story, a room with its own floor finish, one with its own ceiling finish, and "All rooms on this floor".
- **Sweeps and fixtures in the same step:** `expectInOrder(elements: Element[]): void` is written twice, in `wall-finish-section-applies-to.test.tsx` and `wall-finish-section-outside-controls.test.tsx`. Move it to `editor/plan/document-order-test-support.ts` (new) and use it in all four files. "puts the label, ..." in `room-finish-section-scope.test.tsx` stays green. No journey reads the order of the pickers.
- **Implementer may touch:** `editor/plan/room-finish-section.tsx`, `editor/plan/finish-section.css`, `editor/elements/roof/roof-finish-section.tsx`.
- **GREEN approach:** in `RoomFinishPickers`, move `PatternPicker` before `ColorPicker`; `PerceivedColorAndFinish` and `InstalledTexturePicker` follow as now. In `RoofFinishSection`, move `PatternPicker` before `ColorPicker`. `WholeSideControls` has no pattern list and stays. Give the paragraph of `scopeHint` the second class, and add its rule to `finish-section.css` with a comment that says why: the longest sentence wraps in the docked inspector and the others do not. The hints of the wall section stay as they are, and the roof section has none. Correct the comment at `scopeHint`: a line for every state is not enough, its height must stay too.
- **Commits:** `test: put the pattern list first in the finish of a room and of a roof`, `fix: keep the pattern list in place when a finish changes between a color and a pattern`.
- [ ] RED, GREEN, BLUE

### Cycle 4: the cladding buttons say what the press does

- **Behavior:** the names of the two buttons that give up a wall's own cladding follow the story:

  | Place                                 | The story has a cladding                  | The story has none               |
  | ------------------------------------- | ----------------------------------------- | -------------------------------- |
  | "This wall", with an own cladding     | "Use the story's cladding"                | "Remove this wall's cladding"    |
  | "This story", with walls of their own | "Reset the walls to the story's cladding" | "Remove the walls' own cladding" |

  What a press does, and the undo step, stay as they are.

- **Kind:** red-green-blue.
- **Test files:** `editor/plan/wall-finish-section-cladding-names.test.tsx` (new), and the files under "Sweeps".
- **Public signatures** (exist, unchanged): `renderOutsideSection({ outdoor, active, paint })` returns `{ surfaces, dispatch, entry }`; `outdoorWall({ story })`; `STORY`, `OUTSIDE_RIGHT`, `WHOLE_RIGHT`, `scopeOption`, and `pressedScope` in `wall-finish-section-outside-fixtures-test-support.ts`; `claddingOf` and `paintOf` in `editor/paint/cladding-values-fixtures-test-support.ts`.
- **RED cases:**
  1. The four cells of the table. In each, the name of the other column is absent, and so is "Reset them".
  2. Own stucco and no entry of the story, with `hasCladding: true` (another wall is clad): "Remove this wall's cladding". A press sends one `paint/clear` with the key of the region, and the wall then shows its old whole-side color when it has one, else "Plain color".
  3. While "This wall" is shown and the wall keeps its own cladding, the entry of the story is stored and then removed through the session: the name changes with it. (Return `session` from `renderOutsideSection` for this.)
  4. A press on "Remove the walls' own cladding" sends one `paint/set-entries` that removes each of `ownCladdingRefs`.
- **Sweeps and fixtures in the same step:**
  - `wall-finish-section-applies-to.test.tsx`: in the table of "what \"This wall\" says", the row "its own cladding on a story with none" no longer has the button `USE_STORY`.
  - `wall-finish-section-story-actions.test.tsx`: the constant `RESET` and the title that quotes "Reset them".
  - `editor/elements/wall/wall-inspector-story.test.tsx`: "Reset them" twice. The first story is clad ("Reset the walls to the story's cladding"), the second is not ("Remove the walls' own cladding").
  - `wall-finish-section.stories.tsx`: the name in the play function of `StoryWithWallsOfTheirOwn`, whose story is clad. Add to `OutsideWallInStone`, whose story has no entry, an assertion for "Remove this wall's cladding".
  - `tests/cross-layer/opening-stones-and-wall-cladding.test.tsx` keeps "Use the story's cladding": its story is clad.
- **Implementer may touch:** `editor/plan/outside-finish-controls.tsx`, `editor/plan/story-cladding-actions.tsx`.
- **GREEN approach:** in `FaceCladding`, read `treatmentFor(story)` once and choose the text of the button by it. In `StoryCladdingActions`, choose by `treatment`, which is the entry of the story. Keep the `Button` and its place.
- **Commits:** `test: name the cladding buttons after what a press leaves on the wall`, `fix: name the cladding buttons after what a press leaves on the wall`.
- [ ] RED, GREEN, BLUE

### Cycle 5: a second press of "Apply to every story" leaves no undo step

- **Behavior:** a `paint/set-entries` that stores what is stored already is `unchanged`, adds no undo step, and leaves redo alone. This holds today (fact 2), and no test of the paint commands says so.
- **Kind:** pin. One `test:` commit that passes at once, with no product code.
- **Test files:** `core/commands/handlers/set-surface-entries.test.ts`, `editor/elements/wall/wall-inspector-story.test.tsx`.
- **Public signatures** (exist): `setSurfaceEntries` as in cycle 2; a `Dispatcher` with `dispatch`, `undo`, `redo`, `canUndo`, `canRedo`, and `history()`; `inspect(wallId, project)` returns `{ session, paint, surfaces }`.
- **Cases:**
  1. The same command twice, the second with treatments that are equal copies and not the same objects: `applied`, then `{ status: 'unchanged' }`, one history entry, and the paint map is the same object as before the second.
  2. After an unrelated step is undone, a command that changes no entry leaves `canRedo()` true, and redo brings that step back.
  3. One of two stories already has the cladding and the other has not: `applied`, one step, and undo takes back the second story alone.
  4. In the inspector, two presses of "Apply to every story", then one undo: the upper story has no entry, and `canUndo()` is false.
- If a case fails, stop and report. Do not add a comparison to the handler: the dispatcher is the place for it.
- **Commit:** `test: pin that cladding every story a second time leaves no undo step`.
- [ ] Test commit

---

## After the cycles (coordinator)

- [ ] The check chain on the branch, `rgb:audit`, and `schema:check` (no schema change is expected).
- [ ] Story baselines, linux only, from `refresh-story-baselines.yml`. Expected to move: `editor-roomfinishsection--*` and `editor-elements-roominspector--default` (cycle 3; also the stories of a ceiling, which get the empty line), `editor-elements-rooffinishsection--*` and `editor-elements-roofinspector--*` where a roofing list shows (cycle 3), and, among the new pictures of `Editor/WallFinishSection`, `outside-wall-in-stone` (cycle 4). Not expected to move: `editor-wallfinishsection--default`, `--plan-highlighted-face`, `editor-elements-wallinspector--default`, and every scene picture.
- [ ] Journeys to run again: `finish-a-roof`, `finish-a-floor-in-strip-wood`, `edit-color`, `texture-swatches`, `image-texture-finish`, `perceived-color-readout`. The new `clad-a-story-and-a-wall` must use the names of cycle 4. The plan `docs/plans/2026-12-24-clad-an-exterior-wall.md` still has the old ones.
- [ ] In the running app, once: `4 1/2` in the Exposure field of a wall in clapboard, and a change between a pattern and "Plain color" on a room floor. Then a room that follows its story, with the line under "Applies to" in view: the first pattern, then "Same as all rooms". The list does not move.

## Left out

1. The list of image textures still moves when a solid color gives way to an image, because the "Finish" group stands above it in the room, wall, and Outside sections. The finishes specification fixes that order. A follow-up can put the group last in all three.
2. A color picker does not show a refusal of its command. After cycle 2 no known case reaches it.
3. The weak assertion in `e2e/tests/journeys/edit-color.spec.ts`, and a sill and a lintel that meet.
4. Fraction signs such as `½` and typographic inch marks.
