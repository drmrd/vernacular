# Clad an Exterior Wall and a Whole Story: Implementation Plan

Each cycle runs as red-green-blue: a failing test, the least code that passes it, then a review with a green proof of the commit and a refactor commit (or an empty marker commit). The test author sees only the public signatures of this plan.

**Goal:** a user picks a cladding for an exterior wall in the inspector and sees it on the outdoor face, and on that face alone (#1408). Then one choice clads a whole story, a wall can still have a cladding of its own, and both can be taken back (#1412).

**Design:** ADR-0296 and the section "Exterior wall types and cladding finishes" of `docs/specs/2026-06-29-finishes-system.md`, steps 3 and 7 of its build order. Read "The cladding registry", "Colors and size on a clad face", "The paint target", and "The wall inspector" before the first cycle. "The spec" below means that section. This plan needs no decision record of its own, so the number ADR-0313 stays free.

**Architecture:** claddings are a third pattern family in `core/registries/`, so the 3D view and the swatches draw them with no change of their own. `core/paint/` answers the questions about a story: has it a cladding, and which walls have their own. The paint target rule in `editor/paint/entity-surface.ts` and the click in `bridge/react/scene-selection.tsx` ask the same function. The "Wall face" switch gets an Outside option, and new components below it hold the Outside controls.

**Tech stack:** TypeScript, React, Vitest, Storybook. Playwright only after the cycles.

Cycles 1 to 7 are #1408. Cycles 8 to 10 are #1412.

## Global constraints

- `core/` imports no React and no Three.js; `editor/` does not import `engine/`. Every stored change goes through `dispatch(command)`. A handler replaces `state.paint` and never changes the stored map in place.
- ESLint: 40-line functions, 300-line files, 3 parameters, complexity 10, no magic numbers, no nested ternary. A component file exports components only.
- `editor/plan/wall-finish-section.test.tsx` and `core/index.ts` are long. New cases go in new test files.
- Never edit a published schema folder.
- A new component file needs a story beside it, written in the RED commit, or an entry in `scripts/story-coverage/uncovered-components.ts`. Without one of them `scripts/story-coverage/story-coverage.test.ts` fails. The entry goes into the GREEN commit with the file, because the guard also refuses an entry for a file that does not exist.
- US spelling, no em-dashes, invented buildings only, no names of other planner products.
- `refactor:` commits never edit test bodies. No commit has a trailer. Never use `git stash`.

## Order with the other branches

This branch is built on a branch that holds all of these. Check each one before cycle 1, and stop if one is missing:

| Branch                                                    | What this plan uses from it                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `feat/draw-the-outdoor-faces-of-a-wall`                   | `outdoorFaces(geometry)`, `OutdoorFace`, `exteriorRegionRef(wallId, side)`, `outdoorFaceDrawList(wallId, side, floorId)`, `surfaceDrawnAs(paint, list)`, the `story-exterior` ref, `GableWallNode.outsideFallbacks`. A click on an outdoor face already picks `exteriorRegionRef`, and the helper of its cycle 8 turns that back into the whole side. |
| `feat/show-pattern-swatches`                              | `PatternMotif` shapes with `lineTest(leastLine)`, `PatternSwatch({ motif, colors })`, `PatternPicker({ surface, treatment, dispatch })`, and the registry sweeps in `core/patterns/pattern-swatch-registries.test.ts`.                                                                                                                                |
| `feat/finish-one-room`, `feat/give-a-room-its-own-finish` | Schema revision 7, the `room-floor` and `room-ceiling` refs, `ownSurfacePaint`, and `paintTargetForSelection(selectedIds, active, rooms)` with the rows of a room.                                                                                                                                                                                    |

Three more branches touch the same files:

- `feat/finish-a-porch-from-the-inspector` adds porch kinds to `patternFamilyFor` and `PATTERN_LEGENDS`, and a porch row to `paintTargetForSelection`. Whichever lands second keeps both sets of rows and passes the ref, not the kind. Its lists of radio values in `pattern-picker.test.tsx` gain `plain-color` at the head. It also rewrites `paintTargetFor` in `bridge/react/scene-selection.tsx` for porches and roofs (commit 835db710c): the function takes the deps object, and on a selected element it keeps the picked surface only when there is no active surface or the active one belongs to the same whole. Put the wall rule of cycles 6 and 10 in a function of its own that runs first for an exterior region, and leave the rule for every other ref as it is. After the merge run `scene-selection-roof.test.ts` and `scene-selection-porch.test.ts` too.
- `feat/add-brick-bonds` (#1410) adds the `bond` motif and five entries after cycle 2. The Mortar control of cycle 4 serves them with no edit. That plan adds a list of brick sizes and two more length fields beside the size field, with the start units of cycle 4.
- `feat/finish-interior-walls` (#378) gives the whole side of a wall a family of its own. It fills the row that cycle 2 leaves empty.

**The band on the plan (#1409) must merge in the same pull request.** Until it does, a cladding shows in 3D only: the plan asks for whole-side entries and marks nothing for an active story ref.

## Facts this plan relies on

Read from the code on 2026-12-24.

1. `patternFamilyFor` has one product caller, `PatternPicker`, and two test callers: `core/registries/surface-patterns.test.ts` and `core/model/roof-gutter-key.test.ts`.
2. `fillCell` (`core/patterns/pattern-raster.ts`) draws lines in `colors[1] ?? colors[0]` and needs one color at least. The provider keeps the flat tint for a pattern id that no registry holds (`patternParameters`), so a file with an unknown cladding draws and opens.
3. `ColorPicker` dispatches nothing for the color that is already chosen, and reads a pattern as having no chosen color. `color-picker.test.tsx` pins that ("presses no chip for a pattern, even when its first color is a palette color"). Cycle 3 changes it.
4. `useEntitySurfaceBridge` runs only when the selected ids change, and the selection store makes a new set for each `select`. So a click on the selected wall runs the rule again.
5. `commitSelectionAt` sets the active surface before it changes the selection. A second click on a selected wall is told apart by the selection as it was before the click.
6. `planGeometry` is optional in `SceneGraph` and has one entry for each story, by `floorId`. Graphs that a test builds by hand often have none: such a wall has no outdoor face.
7. The nodes of a kind stand in `graph.elements[<kind id>]`. The gable walls of a story are the `gableWalls` of the nodes of kind `ROOF_KIND_ID` with that `floorId`. The gables of a porch roof stand in porch nodes, so reading the roof kind alone leaves them out, as the spec asks.
8. `LiveLengthField` (`editor/plan/length-field.tsx`) needs an `EditorSessionProvider`. It is one undo step for one edit, and shows the sentence of a rejected command.
9. The plan draws the active and the highlighted surface by wall id and side, and does not read `region`. So an active exterior region already marks its side of the wall.
10. Any value below that a renderer gives by eye (colors, roughness) is not pinned by a test.

## Review focus

1. No path stores an exterior key before cycle 5 raises the revision: the click still gives the whole side until cycle 6.
2. On a clad story, a second choice right after the first still goes to the surface that "Applies to" shows (cycle 10). This is the case the spec works hardest for.
3. A color, mortar, size, or image change on a wall that shows the story's cladding writes a copy to the wall and leaves the story entry alone (cycles 7 and 9).
4. "Reset them" also removes an own cladding on a side that has no outdoor face now, and the count does not count it (cycle 9).
5. An empty or a multiple selection clears the target for every kind of surface, so no command can go to a surface that no inspector shows (cycle 6).
6. A floor or a roof keeps its pattern when its color changes, and "Plain color" is there to leave it (cycle 3).

---

## Part A: one wall (#1408)

### Cycle 1: patterns with no line, with lapped boards, and with battens

- **Behavior:** `PatternMotif` gains three kinds, each with a cell, a unit size, and a line test.
- **Kind:** red-green-blue. Hard.
- **Test files:** `core/patterns/plain-raster.test.ts`, `core/patterns/laps-raster.test.ts`, `core/patterns/battens-raster.test.ts` (all new).
- **Public signatures:**

  ```ts
  // core/patterns/pattern-motif.ts, three more members of PatternMotif
  | { kind: 'plain' }
  | { kind: 'laps'; exposure: number; shadowWidth: number }
  | { kind: 'battens'; spacing: number; battenWidth: number; shadowWidth: number }
  // unchanged
  rasterPattern(motif: PatternMotif, colors: readonly Color[]): PatternRaster
  rasterPatternSwatch(motif: PatternMotif, colors: readonly Color[], size: PatternSwatchSize): PatternSwatchRaster
  motifUnitSize(motif: PatternMotif): number
  patternTiling(motif: PatternMotif, unitSize: number): PatternTiling
  ```

- **RED cases**, with `core/patterns/pattern-raster-test-support.ts`:

  | Motif                                       | Cell        | Unit | Raster of 256 pixels                                                                 |
  | ------------------------------------------- | ----------- | ---- | ------------------------------------------------------------------------------------ |
  | `plain`                                     | 1000 square | 1000 | every pixel is the first color, with one color given and with two                    |
  | `laps`, exposure 128, shadow 8              | 128 square  | 128  | rows 0 to 15 are the line in every column, rows 16 to 255 the field                  |
  | `battens`, spacing 256, batten 64, shadow 8 | 256 square  | 256  | columns 0 to 7 and 72 to 79 are the line in every row; 8 to 71 and 80 to 255 are not |

  Also: `patternTiling` at twice the unit size doubles both sides of each cell. The cell is seamless: `laps` has no line that depends on the column, and `battens` none that depends on the row and none that crosses the right edge. A shadow of 0.2 mm still draws one full row or column in the raster. A `plain` swatch of 192 by 128 pixels is one flat color.

- **Sweeps and fixtures in the same step:** none.
- **Implementer may touch:** `core/patterns/pattern-motif.ts`, `core/patterns/pattern-shape.ts`, new `core/patterns/plain-raster.ts`, `laps-raster.ts`, `battens-raster.ts`.
- **GREEN approach:** one file for each kind, like `seams-raster.ts`. The line of a lap stands at the bottom of the exposure. The batten starts where the first shadow ends, so the two shadows fall on the board beside it: `[0, shadow)` and `[shadow + batten, 2 * shadow + batten)`. Each line is at least `leastLine` in size, measured from its start.
- **Commits:** `test: describe a plain pattern, lapped boards, and battens` / `feat: draw a plain pattern, lapped boards, and battens`
- [ ] RED, GREEN, BLUE

### Cycle 2: a surface in the weather offers the claddings

- **Behavior:** the registry holds the five claddings that are not brick, and the picker lists them for an outdoor face, a story, and the outside of a gable.
- **Kind:** red-green-blue.
- **Test files:** `core/registries/claddings.test.ts` (new), `core/color/shadow-color.test.ts` (new), `core/registries/surface-patterns.test.ts`, `editor/paint/pattern-picker.test.tsx`.
- **Public signatures:**

  ```ts
  // core/registries/claddings.ts, exported from core/index.ts
  export type CladdingMaterial = 'brick' | 'stone' | 'stucco' | 'wood'
  export interface CladdingPattern extends SurfacePattern {
    material: CladdingMaterial
  }
  export const CLADDING_PATTERN_REGISTRY_VERSION = 1
  export const builtinCladdingPatterns: Registry<CladdingPattern>
  // core/color/operations.ts, exported from core/index.ts
  /** The color of the shadow that a board or a batten in `color` throws. */
  export function shadowColor(color: Color): Color
  // core/registries/surface-patterns.ts: the parameter was the kind of the ref
  export function patternFamilyFor(surface: SurfaceRef): Registry<SurfacePattern> | undefined
  ```

- **RED cases:**
  1. The entries, in this order, with their id, name, material, and motif: `stucco` "Stucco" stucco `plain`; `clapboard` "Clapboard siding" wood `laps` 114 and 6; `shingle-siding` "Shingle siding" wood `courses` 150, 140, 0.5, 6; `board-and-batten` "Board and batten" wood `battens` 254, 76, 6; `coursed-stone` "Coursed stone" stone `courses` 700, 350, 0.5, 10. Pin no color and no roughness, but every roughness lies between 0 and 1.
  2. Stucco has one color and every other entry two. The second color of each `wood` entry equals `shadowColor` of its first.
  3. `shadowColor(color)` equals `mixColors(color, colorFromHex('#000000'), 0.3)`, and black stays black.
  4. `getEntry(builtinSurfacePatterns, 'clapboard')` is the registry entry. Ids are unique over the three families.
  5. `patternFamilyFor`: floor patterns for `floor` and `room-floor`; roofing for `roof-plane` and `roof-deck`; claddings for `exteriorRegionRef('w', 'left')`, for `{ kind: 'story-exterior', floorId }`, and for a `gable-wall` with side `outside`; `undefined` for a whole wall side, for a `wall-face` with any other region, for a gable with side `inside`, and for the kinds listed today, `chimney` and `porch-part` among them.
  6. The picker for an outdoor face is a group named "Cladding" with the five names, and a click dispatches `paint/assign` under `wall-face:<id>:<side>:exterior` with `treatmentForPattern` of the entry. For the whole side it renders nothing.
- **Sweeps and fixtures in the same step:** `core/registries/surface-patterns.test.ts` (the count over the families, and the list `otherKinds`, which becomes a list of refs); `core/model/roof-gutter-key.test.ts` (passes the ref); the family sweep in `core/patterns/pattern-swatch-registries.test.ts` gains the cladding registry; any other test that calls `patternFamilyFor` with a kind (grep it: the swatch test does).
- **Implementer may touch:** new `core/registries/claddings.ts`; `core/registries/surface-pattern-builder.ts`, `core/registries/surface-patterns.ts`, `core/color/operations.ts`, `core/index.ts`, `editor/paint/pattern-picker.tsx`.
- **GREEN approach:** the colors and the roughness come from the table in the spec. The builder of a cladding takes one color for wood and derives the second. `patternFamilyFor` asks first whether the surface is in the weather and then looks up the kind, and the legend of the picker does the same. Name that question once in the registry file. Leave the rows of chimneys and piers (#1697) and of the room side of a wall (#378) empty.
- **Commits:** `test: list the claddings for a surface in the weather` / `feat: list the claddings for a surface in the weather`
- [ ] RED, GREEN, BLUE

### Cycle 3: a new color keeps the pattern, and "Plain color" removes it

- **Behavior:** a color pick on a surface with a pattern sets the first color of the pattern. "Plain color" is the first choice of every pattern picker.
- **Kind:** red-green-blue.
- **Test files:** `core/paint/pattern-colors.test.ts` (new), `editor/paint/color-picker-pattern.test.tsx` (new), `editor/paint/pattern-picker-plain-color.test.tsx` (new).
- **Public signatures:**

  ```ts
  // core/paint/pattern-colors.ts, exported from core/index.ts
  export type PatternFinish = Extract<SurfaceTreatment, { kind: 'pattern' }>
  /** The pattern with `color` as its first color. The line of a wood cladding becomes the shadow of it. */
  export function patternInColor(treatment: PatternFinish, color: Color): SurfaceTreatment
  // unchanged
  <ColorPicker surface finishId treatment recent dispatch />
  <PatternPicker surface treatment dispatch />
  ```

- **RED cases:**
  1. `patternInColor`: a slate keeps its id, its scale, and its second color; clapboard gets `shadowColor` of the new color; coursed stone keeps its mortar; stucco keeps one color; an id that no registry holds keeps its other colors; the given treatment is not changed.
  2. A chip on a floor in planks, on a roof in slate, and on an outdoor face in clapboard dispatches one `paint/assign` with the pattern in the new color. Today it stores a solid color.
  3. The chip that equals the first color of a pattern is pressed, and a click on it dispatches nothing.
  4. In each family "Plain color" is the first radio button, with the value `plain-color` and a swatch that is one flat field. It is checked for a solid color and for no treatment, and for nothing else: not for a pattern, not for an image, and not for a pattern id that the family does not hold.
  5. A click on it over a pattern dispatches `paint/assign` with `solidTreatment(<first color of the pattern>, 'matte')`. Over an image the color is the tint of the image.
  6. The swatch of "Plain color" shows the color that a click on it would store, or the neutral tint with no treatment.
- **Sweeps and fixtures in the same step:** `editor/paint/color-picker.test.tsx` (the case of fact 3 now presses the chip); `editor/paint/pattern-picker.test.tsx`, `pattern-picker-swatches.test.tsx`, and the stories of the picker, where a count of radio buttons or canvases grows by one; the lists of radio values in `pattern-picker.test.tsx`, which gain `plain-color` at the head; the case in `pattern-picker-swatches.test.tsx` that expects no checked choice (a solid finish and no finish now check "Plain color", and only the unknown id checks nothing); the tests of the room and roof finish sections that expect a solid after a color pick on a pattern (run `editor/plan`, `editor/elements/roof`, and `editor/elements/room` to find them).
- **Implementer may touch:** new `core/paint/pattern-colors.ts`; `core/index.ts`, `editor/paint/color-picker.tsx`, `editor/paint/pattern-picker.tsx`.
- **GREEN approach:** `colorChoiceCommand` gets one more branch beside the one for images. "Plain color" uses the choice component of the other entries with `PatternSwatch motif={{ kind: 'plain' }}` and `surfaceTint(treatment)`. Keep the motif and the color array the same objects between renders, or the swatch paints again for nothing. `assignSurfacePaint` gives the default sheen.
- **Commits:** `test: keep the pattern when a surface gets a new color` / `feat: keep the pattern when a surface gets a new color, and offer a plain color`
- [ ] RED, GREEN, BLUE

### Cycle 4: the mortar color and the size of a cladding

- **Behavior:** a component shows a Mortar color control for brick and stone, and one size field named after the material. Both write the whole treatment back with one value changed. The size field starts in inches, or in millimeters in a metric project.
- **Kind:** red-green-blue.
- **Test files:** `editor/paint/cladding-values.test.tsx` (new), `editor/plan/length-field-start-unit.test.tsx` (new), `core/commands/handlers/paint-pattern-size.test.ts` (new), `editor/paint/cladding-values.stories.tsx` (new, title `Editor/CladdingValues`, stories `CoursedStone` and `Clapboard`).
- **Public signatures:**

  ```tsx
  // editor/paint/cladding-values.tsx
  export interface CladdingValuesProps {
    surface: SurfaceRef
    /** The finish the surface shows now. */
    treatment: SurfaceTreatment | undefined
    recent: Color[]
    preferences: UnitPreferences
    dispatch: (command: ProjectCommand) => void
  }
  export function CladdingValues(props: CladdingValuesProps): ReactElement | null
  // editor/paint/cladding-field-units.ts
  /** Inches and millimeters: a joint or an exposure cannot be read in feet or meters. */
  export const CLADDING_FIELD_UNITS: Record<UnitSystem, AssumedUnit>
  // editor/plan/length-field.tsx, one more optional prop of LengthField and LiveLengthField
  /** The unit the field starts in for each system. Absent means feet and meters. */
  startUnits?: Record<UnitSystem, AssumedUnit>
  ```

- **RED cases:**
  1. Coursed stone: a group named "Mortar" with color chips and a search field labeled "Search mortar colors". The chip of the stored second color is pressed. A click dispatches one `paint/assign` that changes `colors[1]` alone.
  2. The size field shows `scale`. In an imperial project it starts with `in` pressed and shows 13.78 for coursed stone and 4.49 for clapboard; in a metric project it starts with `mm` pressed and shows 350 and 114. Leaving it with no change dispatches nothing. Its label is "Course height" for coursed stone, "Exposure" for clapboard and shingle siding, and "Board spacing" for board and batten.
  3. Over a live session, a typed value is stored after the pause, changes `scale` alone, and one undo brings the old value back.
  4. Wood has no Mortar group. Stucco, a solid color, an image, no treatment, a floor pattern, and an unknown id render nothing.
  5. A refused size does not stay in the field when `surface` changes to another one with the same scale: type 0, leave the field, and render the component again for the other surface. The field shows the stored size and no error.
  6. The command: `assignSurfaceTreatment` with a pattern whose `scale` is 0, negative, not finite, or above 100 m is rejected with the rule `length/positive` and the label "Size", and changes nothing. The same scale passes when the entry under that key already holds it, so a color change on an old file still works.
  7. `LengthField` with no `startUnits` starts in feet or in meters, as today. With `startUnits`, a bare number is read in the start unit, and the user can still pick each unit of the system. A change of the unit system takes the start unit of the new system, also after the user picked another one.
- **Sweeps and fixtures in the same step:** `LENGTH_RULE_SITES` in `core/commands/testing/rule-breaking-samples.ts` gains the site "size of a pattern". Tests that dispatch a pattern with a made-up scale below 1 get 1 or more.
- **Implementer may touch:** new `editor/paint/cladding-values.tsx`; `editor/paint/color-picker.tsx` (take the search field and the two chip rows out into a component that both use, with the label of the search field as a prop); new `editor/paint/color-choices.tsx` for that component, `ColorChoices`; new `editor/paint/cladding-field-units.ts`; `editor/plan/length-field.tsx` and `editor/plan/use-length-entry.ts` (the start units); `scripts/story-coverage/uncovered-components.ts` (one entry for the new component, with the story that shows it: `Editor/ColorPicker`); `core/commands/handlers/paint-commands.ts`.
- **GREEN approach:** `getEntry(builtinCladdingPatterns, patternId)?.material` decides; a table by material gives the label, with `battens` as its one exception by motif. The field is `LiveLengthField` with `inputId` from `surfaceKey(surface)` and `key={surfaceKey(surface)}`, because a live field keeps a refused text until the stored value changes, and the group is a `fieldset` with a `legend`, as in `PatternPicker` and `FinishPicker`. The handler calls `assertPositiveLength`. In `useUnitChoice` the start units take the place of `DEFAULT_ENTRY_UNIT` wherever it stands; that constant stays the default, and its other readers do not change. The constant of the cladding stands in a file of its own, because a component file exports components only. `fix/read-typed-values-as-meant` rewrote much of `use-length-entry.ts`: work on the version that the branch holds after the merge of 0.5.1.
- **Commits:** `test: set the mortar color and the size of a cladding` / `feat: set the mortar color and the size of a cladding`
- [ ] RED, GREEN, BLUE

### Cycle 5: a new schema revision names the two cladding keys

- **Behavior:** the format says what an exterior entry and a story entry mean, and an older build says that a newer build wrote the file.
- **Kind:** red-green-blue. Hard.
- **The number:** the next free one on the branch. It is 8 if the room finishes are the last to raise it. Read `CURRENT_SCHEMA_REVISION` first. The number stands in one constant of the new test, in `tests/format/schema-drift.test.ts`, in `core/model/factories.ts`, in `schema/README.md`, in one sentence of the format specification, and in the folder name. Nowhere else, this plan's other cycles included.
- **Test files:** `core/format/codec/encode-document-claddings.test.ts` (new), `tests/format/schema-drift.test.ts`, `core/format/best-effort-read.test.ts` and `storage/project-files/referenced-assets.test.ts` (one case each).
- **Public signatures:** none new. `encodeDocument`, `decodeDocument`, `CURRENT_SCHEMA_REVISION`, `publishedSchema(version, revision)`, and the helpers of `tests/format/schema-revision-test-support.ts`. Model: `core/format/codec/encode-document-room-finishes.test.ts`.
- **RED cases:**
  1. `CURRENT_SCHEMA_REVISION` is at least the new number. The description of `paint` in that schema contains `wall-face:<wallId>:<side>:exterior` and `story-exterior:<floorId>`, and still the two room keys. The description of `SurfaceTreatment` names claddings and their units. Nothing else differs from the revision before.
  2. A project with a cladding on one wall and one on its story comes back equal from an encode and a decode, and the outdoor side of a wall with its own cladding and of one without give what they gave before.
  3. A document that states the revision before, with both keys in it, opens and keeps them.
  4. A document with a cladding id that no registry holds opens, and a second write holds the same entry with its colors and its scale.
  5. An image under each of the two keys counts as a referenced asset, and a best-effort read keeps both entries.
- **Sweeps and fixtures in the same step:** the drift test names the number.
- **Implementer may touch:** `core/model/factories.ts` (the constant and its comment), `core/model/types.ts` (the comment on `Project.paint`), `core/model/paint.ts` (the comment on `SurfaceTreatment`), `schema/19/revision-<n>/` (new, from `pnpm schema:generate`), `core/format/generated/*.js`, `schema/README.md`.
- **GREEN approach:** reword the comment on `Project.paint` and the one on `SurfaceTreatment`, raise the constant, generate. The comment names the draw order: a wall's own cladding, then the story's, then the whole side.
- **Then one `docs:` commit** (after a pass with the `humanizer` skill): the `SurfaceTreatment` entry of `docs/specs/2026-06-10-vernacular-floor-plan-format.md` names the two keys, the draw order, what a reader does with an entry whose wall or story is gone, and the revision, and cites ADR-0296. Subject: `docs: describe the two cladding keys in the file format`.
- **Commits:** `test: store and reload the cladding of a wall and of a story` / `feat: publish a schema revision with the cladding of a wall and of a story`
- [ ] RED, GREEN, BLUE, format commit

### Cycle 6: a click or a selection targets the outdoor face of a wall

- **Behavior:** the rows of the paint target table for a clad story, applied to every story for now, and the target that goes away with the selection.
- **Kind:** red-green-blue. Hard.
- **Test files:** `core/scene/outdoor-faces-of-story.test.ts` (new), `editor/paint/entity-surface-outdoors.test.ts` (new), `editor/paint/use-entity-surface-bridge-outdoors.test.tsx` (new), `bridge/react/scene-selection-paint-target.test.ts`.
- **Public signatures:**

  ```ts
  // core/scene/outdoor-faces-of-story.ts, exported from core/index.ts
  /** The outdoor faces of one story; none when the graph has no plan geometry for it. */
  export function outdoorFacesOfStory(
    graph: Pick<SceneGraph, 'planGeometry'>,
    floorId: string,
  ): readonly OutdoorFace[]
  /** The sides of a wall that have an outdoor face, left before right. */
  export function outdoorSidesOf(
    faces: readonly OutdoorFace[],
    wallId: string,
  ): readonly ('left' | 'right')[]

  // editor/paint/entity-surface.ts: the third parameter was the rooms alone
  export interface PaintTargetScene {
    readonly graph: SceneGraph
    readonly paint: Project['paint']
  }
  export function paintTargetForSelection(
    selectedIds: ReadonlySet<string>,
    active: SurfaceRef | null,
    scene: PaintTargetScene,
  ): PaintTargetChange
  // unchanged: commitSelectionAt(event, deps), useEntitySurfaceBridge(), isSurfaceOfSelection
  ```

- **RED cases for `paintTargetForSelection`,** on graphs from `deriveSceneGraph` of `houseProject(houseFloor(...))` (`core/bay/bay-house-test-support.ts`; the walls run counterclockwise, so `right` is outdoors) and a garden wall north of the house. "E(w, s)" is `exteriorRegionRef(w, s)`:

  | Selected                                                  | Paint                         | Active before                                      | Result                                |
  | --------------------------------------------------------- | ----------------------------- | -------------------------------------------------- | ------------------------------------- |
  | `south`                                                   | none                          | none, or a face of another wall                    | select E(south, right)                |
  | `south`                                                   | none                          | E(south, right), or a whole side of `south`        | keep                                  |
  | garden wall                                               | none                          | none                                               | select E(garden, left)                |
  | garden wall                                               | own cladding on the right     | none                                               | select E(garden, right)               |
  | garden wall                                               | whole-side entry on the right | none                                               | select E(garden, left)                |
  | a partition                                               | any                           | none                                               | select the whole left side            |
  | a wall of a graph with no geometry                        | any                           | none                                               | select the whole left side            |
  | `bay:bay-1`                                               | none                          | none                                               | select E(facet 0, right)              |
  | `bay:bay-1`                                               | own cladding on facet 2       | none                                               | select E(facet 2, right)              |
  | `bay:bay-1`                                               | any                           | E(facet 1, right)                                  | keep                                  |
  | a bay whose facets have no outdoor face                   | any                           | none                                               | select the whole left side of facet 0 |
  | nothing; two walls; a stack and a wall; a roof and a wall | any                           | any surface, a ceiling and a roof plane among them | clear                                 |

- **RED cases for the hook:** "Escape and reselect on a clad story" of the spec by name; a wall chosen again after a chair starts on its outdoor side; a cladding choice does not run the rule; the paint is read at the change of the selection and not before.
- **RED cases for the click,** with a stub `pick`: a click on an outdoor face makes E(wall, side) the active surface, whether or not the wall is selected, and `requestSample` gets the same ref; a whole side passes through as it is.
- **Sweeps and fixtures in the same step:** remove the import and the `describe('wallFaceForSelection')` block of `entity-surface.test.ts`, because GREEN deletes the function and the new table covers it; the cases that cycle 8 of the outdoor faces plan added to `scene-selection-paint-target.test.ts` (they pin the whole side); every call of `paintTargetForSelection` in `editor/paint/entity-surface*.test.ts`, with one shared helper that builds the scene from rooms; the cases that keep the target for an empty or a multiple selection, which now clear (in `entity-surface.test.ts` nothing selected, several selected, a roof with something else, two stacks and a stack with a wall; in `use-entity-surface-bridge.test.tsx` the empty selection and more than one entity; in `use-entity-surface-bridge-rooms.test.tsx` the two cases of a room that is selected again after the selection was empty or held both rooms, which expected the room's own ceiling because the ceiling of the story stayed the target, and now expect the room's own floor); the faces in `tests/cross-layer/story-band-paint-target.test.tsx`, which become exterior regions; `editor/library/use-texture-apply.test.tsx` if a case relies on a target that stays with no selection. In `use-entity-surface-bridge.test.tsx` only the empty selection and the case of more than one entity change. The cases that expect the left face name walls that the graph does not hold, and they stay, so the rule must take a wall with no node. `tests/cross-layer/shell-providers-wall-face.test.tsx` stays green without an edit.
- **Implementer may touch:** new `core/scene/outdoor-faces-of-story.ts`; `core/index.ts`, `editor/paint/entity-surface.ts` (over 300 lines after this: move the wall and bay rows to a new `editor/paint/outdoor-paint-target.ts`), `editor/paint/use-entity-surface-bridge.ts`, `bridge/react/scene-selection.tsx`.
- **GREEN approach:** delete the helper of the outdoor faces plan; `wholeSurfaceOf` already returns a wall ref unchanged. The wall rows replace `wallFaceForSelection`, which has no other product caller. A side has its own cladding when the paint has an entry under `surfaceKey(exteriorRegionRef(...))`. The first facet of a bay is the first by index with an outdoor face. The hook reads the graph and the paint from the session inside its effect.
- **Commits:** `test: target the outdoor face of a selected or clicked wall` / `feat: target the outdoor face of a selected or clicked wall`
- [ ] RED, GREEN, BLUE

### Cycle 7: the wall inspector offers Outside

- **Behavior:** the "Wall face" switch has an Outside option for a side in the weather, and Outside shows the cladding controls. This completes #1408.
- **Kind:** red-green-blue. Hard.
- **Test files:** `core/scene/outdoor-extent.test.ts` (new), `editor/plan/wall-finish-section-outside.test.tsx` (new), `editor/elements/wall/wall-inspector-outside.test.tsx` (new, over a live session), `editor/library/use-texture-apply-outside.test.tsx` (new), `editor/plan/wall-finish-section.stories.tsx`.
- **Public signatures:**

  ```ts
  // core/scene/outdoor-faces-of-story.ts
  export type OutdoorExtent = 'none' | 'part' | 'whole'
  /** How much of one side of a wall of that length stands outdoors. */
  export function outdoorExtentOf(
    faces: readonly OutdoorFace[],
    side: { wallId: string; side: 'left' | 'right'; lengthMm: number },
  ): OutdoorExtent

  // editor/plan/outdoor-wall.ts
  export interface OutdoorWall {
    readonly floorId: string
    readonly extents: Readonly<Record<'left' | 'right', OutdoorExtent>>
    readonly preferences: UnitPreferences
  }

  // editor/plan/wall-finish-section.tsx: one new optional prop
  interface WallFinishSectionProps {
    wallId: string
    treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
    recent: Color[]
    dispatch: (command: ProjectCommand) => void
    /** Absent for a wall with no outdoor face. */
    outdoor?: OutdoorWall | undefined
  }

  // editor/paint/shown-outdoor-treatment.ts
  /** What an outdoor face shows: its own cladding, else that of its story, else the whole side. */
  export function shownOutdoorTreatment(
    face: { wallId: string; side: 'left' | 'right'; floorId: string },
    treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined,
  ): SurfaceTreatment | undefined
  ```

- **RED cases:**
  1. `outdoorExtentOf`: whole for the outer side of a house wall and for both sides of a garden wall; part for a wall with a neighbor room along some of it, for two faces with a gap, and for the outer side of the host wall of a bay; none for a side toward a room. Two faces that meet and cover the length give whole. The ends and the joins of the faces are compared within `LENGTH_TOLERANCE_MM`, because the distances come from a projection: an end or a join that is off by less still gives whole.
  2. The options of the switch, in this order:

     | Left  | Right | Options                    | Line under the label                                                                |
     | ----- | ----- | -------------------------- | ----------------------------------------------------------------------------------- |
     | none  | none  | A, B                       | as today                                                                            |
     | none  | whole | Outside, A                 | "Outside is the face in the weather. A letter stands for a whole side of the wall." |
     | none  | part  | Outside, A, B              | the same                                                                            |
     | whole | whole | Outside A, Outside B       | "Outside A and Outside B are the two faces of the wall, both in the weather."       |
     | part  | whole | Outside A, Outside B, A    | as the second row                                                                   |
     | whole | part  | Outside A, Outside B, B    | as the second row                                                                   |
     | part  | part  | Outside A, Outside B, A, B | as the second row                                                                   |
     | whole | none  | Outside, B                 | as the second row                                                                   |
     | part  | none  | Outside, A, B              | as the second row                                                                   |

     The row (part, part) is a wall that runs from a room out through an outer wall. The rows with "none" on the right are house walls drawn clockwise.

  3. Outside is pressed when the exterior region of a side is active, and the letter when the whole side is. With no active surface, or with a surface of another wall, the section shows the first option, the controls read and write the surface that a click on that option gives, and nothing becomes active. A click on Outside makes the exterior region active, and a click on a letter the whole side.
  4. The active surface can lose its option while the wall stays selected: a whole side that has no letter now, or the exterior region of a side that has no outdoor face now, also with no `outdoor` prop. The section then shows the option that the side has and makes its surface active. Over a live session: draw a room, select one of its walls with the whole side toward the room active, and undo the wall that closed the room. Both sides are outdoors now, and the exterior region of that side is active. Redo makes the whole side active again.
  5. The plan highlight is the whole side for Outside too. Pointing at an option highlights its side. A highlight from the plan previews the Outside option of that side, or its letter when it has none.
  6. Under Outside the section holds, in this order: the picker "Cladding", the colors, the values of cycle 4, the perceived color of `exteriorRegionRef`, the "Finish" picker for a solid color only, and the image textures. Under a letter it holds what it holds today, and no picker "Cladding".
  7. The controls show `shownOutdoorTreatment` and write to the exterior region: over a story in clapboard, a color chip stores clapboard in that color on the wall and leaves the story entry as it was; over an old whole-side color, that color is the pressed chip.
  8. Over a live session: choose "Clapboard siding" on an outside wall. The paint has that one key. The side toward the room keeps its paint. One undo removes the entry, and the section shows "Plain color" again.
  9. "Apply texture" with an exterior region active stores the image there, and `activeTexture` is the image that the face shows, the story's included.

- **Sweeps and fixtures in the same step:** the stories and tests of the section need none, because the new prop is optional. `wall-inspector.test.tsx` and the story `Editor/Elements/WallInspector` use a lone wall, which now has the options Outside A and Outside B: change what they look for. New stories: `OutsideWall`, `OutsideWallInStone`, `GardenWall`.
- **Implementer may touch:** `core/scene/outdoor-faces-of-story.ts`, `core/index.ts`, `editor/plan/wall-finish-section.tsx`, new `editor/plan/outdoor-wall.ts`, `editor/plan/wall-face-options.ts`, `editor/plan/use-wall-face-option.ts`, and `editor/plan/outside-finish-controls.tsx`; `scripts/story-coverage/uncovered-components.ts` (one entry for the new component, with the story that shows it: `OutsideWall`); `editor/plan/use-wall-face-highlight.ts`, `editor/elements/wall/wall-inspector.tsx`, new `editor/paint/shown-outdoor-treatment.ts`, `editor/library/use-texture-apply.ts`.
- **GREEN approach:** a list of options, each with a value, a label, a side, and the ref it activates, replaces `FACES`. The section picks the option of the active surface, else the one that the side of that surface has, else the first. `use-wall-face-option.ts` holds that rule in place of `useActiveWallSide`, with the one effect of case 4. It has to change the active surface and not only what the section shows, because "Apply texture" writes to the active surface, and a whole-side entry would lie hidden under a story cladding. `outside-finish-controls.tsx` holds the controls of case 6, so that the bay inspector (#1789) can mount it. `shownOutdoorTreatment` walks `outdoorFaceDrawList`. The wall inspector derives the faces in a `useMemo` on the plan geometry, because a live field renders it at each key.
- **Commits:** `test: choose a cladding for the outdoor face of a wall in the inspector` / `feat: choose a cladding for the outdoor face of a wall in the inspector`
- [ ] RED, GREEN, BLUE

## Part B: a whole story (#1412)

### Cycle 8: one command writes many surfaces, and a story brings its cladding

- **Behavior:** `paint/set-entries` stores and removes several entries in one step. A new story takes the cladding of its neighbor, and a deleted story takes its entry with it.
- **Kind:** red-green-blue. Hard.
- **Test files:** `core/commands/handlers/set-surface-entries.test.ts` (new), `core/commands/handlers/story-cladding-with-its-floor.test.ts` (new).
- **Public signatures:**

  ```ts
  // core/commands/handlers/paint-commands.ts, exported from core/index.ts
  export const SET_SURFACE_ENTRIES = 'paint/set-entries'
  export interface SurfaceEntryChange {
    surface: SurfaceRef
    /** Left out, the entry of the surface is removed. */
    treatment?: SurfaceTreatment
  }
  export interface SetSurfaceEntriesParams {
    entries: readonly { key: string; treatment?: SurfaceTreatment }[]
  }
  export function setSurfaceEntries(
    changes: readonly SurfaceEntryChange[],
    description: string,
  ): CommandOf<PaintCommands, typeof SET_SURFACE_ENTRIES>
  // unchanged: addFloor(name, options), removeFloor(floorId)
  ```

- **RED cases for the command:** two entries stored and one removed in one dispatch, with one history entry, and one undo and one redo; an entry that is not named stays the same object; removing the last entry leaves no `paint`, and undo brings it back; only missing keys to remove, or an empty list, gives the outcome `unchanged`; the last of two changes to one surface wins; a pattern with a bad size is rejected as in cycle 4 and no entry changes; a room surface throws, because this command keeps no room record.
- **RED cases for the stories:**
  1. A story added above a clad one has the same treatment under its own `story-exterior` key, in the same undo step. With a clad story below and another above, it takes the one below. With clad stories at 0 and 3000 and a new one at 6000, it takes the one at 3000. A basement below a clad story takes the one above.
  2. "Nearest" is one story and not the nearest that is clad: when the story below is bare, the new story is bare, though a story farther down has a cladding.
  3. A plan with no story entry gets no `paint`. No own cladding of a wall is copied.
  4. Deleting a story removes its story entry, keeps the entries of its walls and of the other stories, and undo restores it. A refused deletion (a chimney stands on the story) changes nothing.
- **Sweeps and fixtures in the same step:** a sample of the command in `PAINT_AND_SITE_SAMPLES` (`core/commands/testing/project-command-samples.ts`); the list and the interface `Returned` of "the paint commands" in `core/commands/project-command-map-finishes-and-site.test.ts`; a second length site in `rule-breaking-samples.ts`. `command-removals.ts` needs no row, because a paint entry has no probe of its own.
- **Implementer may touch:** `core/commands/handlers/paint-commands.ts`, `core/commands/handlers/project-command-handlers.ts`, `core/index.ts`, and new `core/paint/story-paint.ts` for the copy and the removal of a story entry.
- **GREEN approach:** build the next map once with the helpers of `core/model/paint.ts`, and assign it only when it differs. The check of the size is the function of cycle 4. The neighbor of a new story is `floorBelowOf`, else `floorAboveOf`, over the floors with the new one in the list.
- **Commits:** `test: set several surfaces in one step and give a new story its cladding` / `feat: set several surfaces in one step and give a new story its cladding`
- [ ] RED, GREEN, BLUE

### Cycle 9: "Applies to" gives one wall or the whole story a cladding

- **Behavior:** the Outside controls work on the story or on the wall, say when a wall shows its story's cladding, and hold the actions that take a cladding back or spread it.
- **Kind:** red-green-blue. Hard.
- **Test files:** `core/scene/story-exterior.test.ts` and `core/paint/story-cladding.test.ts` (new), `editor/plan/wall-finish-section-applies-to.test.tsx` (new), `editor/plan/wall-finish-section-story-actions.test.tsx` (new), `editor/elements/wall/wall-inspector-story.test.tsx` (new, over a live session), `editor/plan/wall-finish-section.stories.tsx`.
- **Public signatures:**

  ```ts
  // core/scene/story-exterior.ts, exported from core/index.ts
  export interface StoryExterior {
    readonly floorId: string
    readonly outdoorFaces: readonly OutdoorFace[]
    readonly gableWalls: readonly GableWallNode[]
  }
  /** The outside of one story of the graph: its outdoor faces, and the gable walls of its roofs. */
  export function storyExteriorOf(
    graph: Pick<SceneGraph, 'planGeometry' | 'elements'>,
    floorId: string,
  ): StoryExterior

  // core/paint/story-cladding.ts, exported from core/index.ts
  export function storyHasCladding(paint: Project['paint'], story: StoryExterior): boolean
  /** How many walls and bay facets have their own cladding on a side that is outdoors now. */
  export function ownCladdingCount(paint: Project['paint'], story: StoryExterior): number
  /** The own claddings of every wall and facet of the story, on both sides, drawn or not. */
  export function ownCladdingsOnStory(
    paint: Project['paint'],
    walls: readonly WallSceneNode[],
    floorId: string,
  ): readonly SurfaceRef[]

  // editor/plan/outdoor-wall.ts: one more field of OutdoorWall
  readonly story: {
    /** Whether the story counts as clad, by the rule of the paint target. */
    readonly hasCladding: boolean
    readonly ownCladdings: number
    readonly ownCladdingRefs: readonly SurfaceRef[]
    readonly otherFloorIds: readonly string[]
  }
  ```

- **RED cases for `storyExteriorOf`:** the faces and the roof gables of the story asked for, none of another story, and no porch gable; empty lists for a graph with no plan geometry and no roof.
- **RED cases for `storyHasCladding`:** true for the story entry; for an own cladding on a side with an outdoor face, of a wall and of a facet; for an entry on the outside of a gable of a roof of the story. False for no paint; for a whole-side entry; for an own cladding on a side with no outdoor face; for the inside of a gable; for a porch gable; for the entries of another story. `ownCladdingCount` counts a garden wall clad on both sides once, and leaves the gable out. `ownCladdingsOnStory` holds the undrawn one too, and no whole side.
- **RED cases for "Applies to":**
  1. It is the first control under Outside, with "This story" and "This wall". It shows the first for the story ref and the second for an exterior region. The other option makes the other surface active. Under a letter it is absent.
  2. A click on Outside gives the story ref when `hasCladding` is false, and the exterior region of that side when it is true. The same surface is used when no option matches the active one, as in cases 3 and 4 of cycle 7: the story on a bare story, the exterior region on a clad one. The story ref on a wall that has no outdoor face now gives the whole left side.
  3. Under "This story" the controls show and write the entry of the story, and nothing for a story with none.
  4. On a garden wall, "This story" and then "This wall" comes back to the side that was shown. With the story ref active from outside, the switch shows Outside A.
  5. With "This wall", no own cladding, and a story entry: the line "This side shows the cladding of its story." With no story entry, or with an own cladding, no line. With an own cladding: the button "Use the story's cladding", which dispatches `paint/clear` for the region. Without one: no button.
- **RED cases for the story actions,** under "This story" only:

  | Control                                                                                | Shown                                                   | Dispatches                                                     |
  | -------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------- |
  | "Remove the story's cladding"                                                          | when the story has an entry                             | `paint/clear` for the story ref                                |
  | "Apply to every story"                                                                 | when the plan has another story; disabled with no entry | one `paint/set-entries` with this entry for each other story   |
  | "1 wall has its own cladding." or "3 walls have their own cladding." with "Reset them" | when the count is not 0                                 | one `paint/set-entries` that removes each of `ownCladdingRefs` |

- **RED cases over a live session:** a wall in stucco on a clapboard story, then "Use the story's cladding" shows clapboard; "Apply to every story" and "Reset them" are one undo step each; after a room covers the clad side of one of two walls, the count is 1, and "Reset them" removes both entries.
- **Sweeps and fixtures in the same step:** the values of `outdoor` in the tests and stories of cycle 7 get the field `story`; the cases of cycle 7 that reach the exterior region by a click on Outside, by the first option, or by the loss of a letter would give the story on a bare story, so they get `hasCladding: true`, or a story entry in the live tests; put one builder `outdoorWall(overrides)` in `editor/plan/outdoor-wall-test-support.ts`. New stories: `OutsideWallOnABareStory`, `OutsideWallThatShowsItsStory`, `StoryWithWallsOfTheirOwn`.
- **Implementer may touch:** new `core/scene/story-exterior.ts` and `core/paint/story-cladding.ts`; `core/index.ts`, `editor/plan/outdoor-wall.ts`, `editor/plan/wall-finish-section.tsx`, `editor/plan/wall-face-options.ts`, `editor/plan/outside-finish-controls.tsx`, `editor/plan/use-wall-face-option.ts`, new `editor/plan/story-cladding-actions.tsx`, `scripts/story-coverage/uncovered-components.ts` (one entry for the new component, with the story that shows it: `StoryWithWallsOfTheirOwn`), `editor/elements/wall/wall-inspector.tsx`.
- **GREEN approach:** `Segmented label="Applies to"` as in the roof section, and `Button` with the default variant as "Same as the roof". The line uses the class `finish-section__hint`. The side is state of the section, set by each choice of an option and by an active region; the inspector builds the section again for each wall. The readout stays on the exterior region of that side in both modes. The nodes of the roof kind come from `graph.elements`, as in fact 7.
- **Commits:** `test: apply a cladding to a whole story or to one wall` / `feat: apply a cladding to a whole story or to one wall`
- [ ] RED, GREEN, BLUE

### Cycle 10: the first cladding on a story goes to the story

- **Behavior:** the rows of the paint target table for a story with no cladding, and a target that stays while the wall stays selected.
- **Kind:** red-green-blue. Hard.
- **Test files:** `editor/paint/entity-surface-stories.test.ts` (new), `bridge/react/scene-selection-story.test.ts` (new), `tests/cross-layer/cladding-paint-target.test.tsx` (new), `editor/library/use-texture-apply-outside.test.tsx` (cases).
- **Public signatures:**

  ```ts
  // editor/paint/entity-surface.ts
  export interface PaintTargetScene {
    readonly graph: SceneGraph
    readonly paint: Project['paint']
    /** The id of the one entity that was selected before this change, if there was one. */
    readonly selectedBefore?: string | undefined
  }
  export function isSurfaceOfSelection(
    surface: SurfaceRef,
    selectedIds: ReadonlySet<string>,
    graph: Pick<SceneGraph, 'walls' | 'rooms' | 'planGeometry'>,
  ): boolean

  // bridge/react/scene-selection.tsx: commitSelectionAt(event, deps), one more optional dep
  /** The scene and the paint at the click. Without it every story counts as clad. */
  readScene?: () => { graph: SceneGraph; paint: Project['paint'] }
  ```

- **RED cases for the selection,** on the house and garden wall of cycle 6. "Story" is the `story-exterior` ref of the wall's story:

  | Story | Selected before | Active before                           | Result for the selected wall or bay   |
  | ----- | --------------- | --------------------------------------- | ------------------------------------- |
  | bare  | another         | none, or the story ref of another floor | select its story                      |
  | bare  | another         | its story                               | keep                                  |
  | bare  | any             | its exterior region                     | keep                                  |
  | clad  | another, none   | its story                               | select the exterior region of cycle 6 |
  | clad  | itself          | its story                               | keep                                  |
  | any   | any             | its story, and it has no outdoor face   | select the whole left side            |

  Each row runs for a wall and for a bay. "Clad" runs once by the story entry, once by a wall, once by one facet of a bay, and once by a gable.

- **RED cases for the click,** with a stub `pick` and `readScene`: an outdoor face of a wall that is not selected gives the story ref on a bare story and the exterior region on a clad one; the wall that is the one selected entity gives the exterior region in both; one of several selected walls counts as not selected; a facet gives the story of its bay; a whole side and a gable pass through; the sample always asks for the exterior region that was hit; without `readScene`, the exterior region.
- **RED cases for `isSurfaceOfSelection`:** the story ref for any selected wall or bay with an outdoor face, on a bare and on a clad story; not for a partition, not for a wall of another story, not for a room or a roof. "Apply texture" with the story ref active stores the image on the story.
- **RED cases across the layers:** a live session with `useEntitySurfaceBridge`, `commitSelectionAt`, and the commands. Each case of the spec with #1412 in its last column, by its name: "Two choices in a row", "Two choices with a plan click between them", "Escape and reselect on a bare story", "Several selected, then one", "Undo of the first cladding", "Two stories", "The only own cladding is on a side that lost its outdoor face". A plan click is `selection.select(ref)`. In the first two, also assert that the wall has no entry of its own. One more case comes from #1412: a garden wall has its own cladding on the left only. A 3D click on its right side targets the right side, and that is still the target after the wall is selected.
- **Sweeps and fixtures in the same step:** the cases of cycles 6 and 7 that select or click an outside wall with no paint now give the story, so they get a story entry in their paint. `story-band-paint-target.test.tsx` stays green, because it passes no `readScene` and a wall keeps an exterior region of its own (the third row above). `bridge/react/scene-selection-component.test.tsx` mounts `SceneSelection` with no session: give it an `EditorSessionProvider`, and add one case that a click on an outdoor face of a bare story makes the story active. That case fails when the component does not pass `readScene`.
- **Implementer may touch:** `editor/paint/entity-surface.ts`, `editor/paint/outdoor-paint-target.ts`, `editor/paint/use-entity-surface-bridge.ts`, `editor/library/use-texture-apply.ts`, `bridge/react/scene-selection.tsx`.
- **GREEN approach:** both callers ask `storyHasCladding(paint, storyExteriorOf(graph, floorId))` with the `floorId` of the wall node. The hook already keeps a ref for the room that was selected before; widen it to the one element of the last run, or none when that was empty or several. `SceneSelection` reads the session inside the callback, so a change of the paint does not attach the listeners again.
- **Commits:** `test: send the first cladding on a story to the whole story` / `feat: send the first cladding on a story to the whole story`
- [ ] RED, GREEN, BLUE

---

## After the cycles

The coordinator does these.

### Pictures

- [ ] Story baselines, linux only. New: `editor-claddingvalues--*` (2) and the six new stories of `Editor/WallFinishSection`. Expected to move: every picture with a pattern picker, which gains "Plain color" (`editor-patternpicker--*`, `editor-elements-rooffinishsection--default` and `--plane-with-its-own-finish`, `editor-elements-roofinspector--*`, `editor-elements-roominspector--default`, and the pictures of a room's floor); `editor-patternswatch--every-built-in-pattern`, which loops over the registry; `editor-elements-wallinspector--default`. Expected not to move: `editor-wallfinishsection--default` and `--plan-highlighted-face`.
- [ ] Look at the longest state, "This story" in coursed stone with walls of their own, at the width of the inspector. "Outside A", "Outside B", and "A" must fit in the switch, or the switch gets `wrap`.
- [ ] No scene baseline moves. The pictures of a clad building are #1411. Look once at a clapboard story and a stone wall in the live 3D view: lap lines level around a corner and across the strip between two stories, and no cladding in a room.

### Journeys

- [ ] New `e2e/tests/journeys/clad-a-story-and-a-wall.spec.ts`, with a `required` entry `clad-a-story-and-a-wall` in `e2e/journey-coverage.json` and `e2e/JOURNEYS.md`: draw a room, select a wall, see "This story", choose "Clapboard siding", and choose "Board and batten" next, which still goes to the story. Select another wall, see "This wall" and the line about its story, and choose "Stucco". On the first wall, choose "This story": the count says 1 wall. "Reset them", undo, reload the page, and see both claddings again.
- [ ] Present journeys to run and correct if needed: `edit-color` (a lone wall now starts on "Outside A" and the story), `perceived-color-readout` (clicks the room side, so its letter must still be pressed), `texture-swatches` and `image-texture-finish` (apply an image to a selected wall), `finish-a-roof` (a color after a roofing now keeps the roofing).

### Documents and issues

- [ ] No user guide exists yet. When it does, it gets a page on cladding.
- [ ] The pull request closes #1408 and #1412. It holds or follows #1409.
- [ ] Full check chain, a green proof over the range, and the commit sequence audit, after the last merge into the branch.

## Defaults taken

1. **The mortar control comes with cycle 4 and not with the brick bonds (#1410).** The spec gives it to that step, but coursed stone is in the registry from cycle 2 and has mortar. #1410 then adds only the size of the brick.
2. **The size field is built here.** The spec describes it and no issue names it. Without it a narrow clapboard of an old house cannot be drawn, which is the main reason to have the field.
3. **A pattern size obeys the rule of every other length: 1 mm to 100 m.** Today `paint/assign` takes any number. An entry that already has a bad size keeps it, so an old file can still be edited.
4. **The option Outside stands before the letters,** because a person who selects an outside wall mostly comes for the outside.
5. **"Plain color" over an image stores the tint of the image.** The spec speaks of patterns only. "No image" in the texture picker does the same today.
6. **"Apply to every story" is hidden in a plan of one story** and disabled, as the spec says, when the story has no entry.
7. **A click on one of several selected walls counts as a first click.** The spec says "already selected". Such a click changes the selection to that wall, so it becomes the selection anew.
8. **A new story copies its nearest neighbor even when that one is bare.** The spec says the nearest story, not the nearest clad one. A story that sits on a bare one should not appear in brick.
9. **`paint/set-entries` refuses the surfaces of one room,** because a room finish needs its room record and no action here writes one.
10. **An active surface whose option goes away moves to the option that its side has now** (cycle 7, case 4). The design said that undo never sets the target. It meant the undo of a cladding, and the spec and ADR-0296 now name this one exception.
11. **The size fields start in inches or in millimeters** (cycle 4), where every other length field starts in feet or meters. An exposure of 4 1/2 inches reads 0.375 in feet. In metric, `formatAdaptiveLength` already writes a length under 100 mm in millimeters, and a mortar joint would read 1 in centimeters. Both units are one press away. The plan of the brick bonds follows the same rule.

There is no open question for the owner.

## Left out

- The band on the plan and the mark for an active story: #1409. The highlight of a face on the plan stays the whole side until then.
- The brick bonds and the brick sizes: #1410. Pictures of a clad building: #1411. Claddings on chimney stacks: #1697. The gable wall in the inspector: #1616.
- The Finish section of a bay: #1789. Until then a bay shows its story's cladding, and only "apply texture" gives a facet one of its own.
- Finishes for the room side of a wall: #378 and #1616.
- Leftover entries of deleted walls: #1323.
- Several claddings on one side of a wall, corner boards, and one entry for a whole building, as in "Left for later" of the spec.
