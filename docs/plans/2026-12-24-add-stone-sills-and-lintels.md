# Add Stone Sills and Lintels to Openings in Masonry Walls: Implementation Plan

Each cycle runs as red-green-blue: a failing test, the least code that passes it, then a review and a refactor commit (or an empty marker commit). The coordinator's queue runs `pnpm green:proof` for each `feat:` commit. The test author sees only the public signatures of this plan.

**Goal:** an opening stores a setting for its sill and one for its lintel (#1651). A part with no setting is stone when the outdoor face of the opening draws a brick or stone cladding. The 3D view builds the stones on that face, the plan draws the sill, and the opening inspector sets both parts and their sizes.

**Design:** ADR-0310, and the section "Sills and lintels on openings (#1651)" of `docs/specs/2026-06-29-finishes-system.md`. Read ADR-0310 first; its decision numbers are cited below. The default rule itself is decision 12 of ADR-0296.

**Architecture:** the model gains `Opening.sill` and `Opening.lintel` (a schema revision, no migration). A registry gives the sizes of a stone. Three `core/scene/` modules do the work with no Three.js: which parts an opening has, the box of each part in the frame of the opening, and the stones of a whole story from its outdoor faces and its paint store. The engine turns the boxes into meshes in the object of the opening, beside the group that a door or sash motion moves, and does not touch the wall builder. The editor reads the same result for the inspector and the plan.

**Tech stack:** TypeScript, Vitest, Three.js (engine only), React with Testing Library (inspector), Playwright (two scene pictures and one journey, after the cycles).

## Global constraints

- `core/` imports no React and no Three.js; `engine/` is the only Three.js importer; every change of the model goes through `dispatch(command)`.
- The wall builder files (`engine/scene/wall-builder.ts`, `wall-prism.ts`, `wall-span.ts`, `wall-head-band.ts`, `wall-aperture-union.ts`, `wall-opening-clip.ts`, `wall-opening-outline.ts`, `wall-opening-runs.ts`, `outdoor-wall-sections.ts`) are not touched in any cycle. A stone covers the wall face and cuts nothing.
- Never edit a published schema folder (`schema/19/vernacular.schema.json` and `schema/19/revision-1` to the highest one on the base branch). Only `pnpm schema:generate` writes the new folder and the generated files.
- The revision number is named in few places: `core/model/factories.ts` (the constant and its comment), the reminder case of `tests/format/schema-drift.test.ts`, the constant of the codec test of cycle 2, `schema/README.md`, and the generated folder. It is revision 8: revision 7 is the finish of one room (ADR-0298). `feat/clad-an-exterior-wall` and `feat/divide-finishes-on-walls-and-ceilings` each take one more number later, whichever comes next at that time.
- ESLint: 40-line functions, 300-line files (blank lines and comments not counted), 3 parameters, complexity 10, no magic numbers, no nested ternary. Three files of this plan are at or near the file limit; see fact 16.
- US spelling, no em-dashes, invented buildings only, no names of other planner products.
- `refactor:` commits never edit test bodies. No commit has a trailer. Never use `git stash`.

## Order with the other lanes

This work is step 10 of the build order of the finishes specification. Its base is the group branch `feat/clad-and-finish-surfaces-on-0-5-1`, which holds the walls and openings of 0.5.1 (ADR-0320), the finish of one room, and the outdoor faces of a wall. Cycles 1 to 5 are built on it.

- Cycles 1 to 5 needed nothing from another lane.
- On the base branch already: `outdoorFaces` and `outdoorFaceAt` (`core/scene/outdoor-faces.ts`), `exteriorRegionRef` and `outdoorFaceDrawList` (`core/paint/outdoor-face-surfaces.ts`), `surfaceDrawnAs` (`core/paint/surface-drawn-as.ts`), and the export of `distanceAlongWall` (`core/scene/wall-room-sides.ts`).
- Not on the base branch: the cladding registry. Cycles 6 to 9 need cycle 2 of `docs/plans/2026-12-24-clad-an-exterior-wall.md` (#1408, branch `feat/clad-an-exterior-wall`). It gives `core/registries/claddings.ts` with `CladdingMaterial`, `CladdingPattern.material`, `builtinCladdingPatterns`, and the entries `stucco`, `clapboard`, `shingle-siding`, `board-and-batten`, and `coursed-stone`.
- That registry has no brick. `brick-running-bond` comes with cycle 3 of the plan of `feat/add-brick-bonds` (#1410), which is built on the wall cladding. So in the cases of cycles 6 to 9 a "brick" story, wall, or door means one in `coursed-stone`, and cycle 6 tests the material `brick` on its own. Cycle 10 waits for #1410.
- The work on wall tops under roofs (#1342, ADR-0297, branch `fix/cut-wall-tops-to-the-roof`) gives a wall node a cut top, `WallSceneNode.topCut`. The base branch does not have it. Cycle 6 reads it for the lintel when the base branch has it; see the note there.

## Facts this plan relies on

No prototype was built for this plan. The facts were read first at `main` 3ccbd79c9 and read again on the base branch at dadb596ba with cycles 1 to 5 on it.

1. The frame of an opening node: `along` is the unit vector from the start of its host wall to its end, and `normal` is `along` turned to the left, toward the positive side (`deriveOpeningGeometry`, `core/topology/openings.ts`). The positive side of a wall is the side `left` of an outdoor face. So `across` values greater than 0 lie on the `left` side.
2. `OpeningSceneNode.hostWallId` is the id of the model wall, also for a facet of a bay (`bay:<id>:facet:<n>`). The wall node of that wall has the id `WALL_NODE_PREFIX + hostWallId`. `OutdoorFace.wallId` is the same model id.
3. The void of an opening spans `-width / 2` to `width / 2` along and `sillHeight` to `sillHeight + height` up, in the frame of the opening (`core/scene/opening-void.ts`). The wall cuts it off at its top: the node carries `hostHeight`, `wallTopOf(node)` reads it, and `heightBelowWallTop(node)` is what is left of the height, 0 or less for an opening that lies wholly above the wall (`core/scene/wall-height.ts`; ADR-0320, rule 5). A type that the registry does not know, or one with no `voidContour`, is cut as a rectangle.
4. `OpeningFillExtent` (`core/scene/opening-fill.ts`) is `{ min, max }`. The fill builder turns extents `{ along, up, across }` into a box through `boxPositions` (`engine/scene/opening-fill-builder.ts`, private today). The winding of that box is not kept outward, which is why the leaf and glass materials are double sided.
5. The opening nodes are cached by the `Opening` object and its host wall (`core/scene/scene-graph-deriver.ts`), and the derivation gets no paint store. A command that replaces the `Opening` object gives a new node. The `center` and the `width` of a node are those of the drawn place. A stored `position` can lie before the start or past the end of the wall (ADR-0320, rules 2 to 4), so nothing here reads it, and two openings of a short wall can be drawn over each other.
6. `perNodeBuilder` reuses the object of a node only while the node object is the same, the `materials` of the context are the same object, and the `stamp` is `Object.is`-equal. The `materials` change with every paint change, so a paint change rebuilds every opening anyway. A change of the rooms changes neither the opening node nor the materials, so the stones need a `stamp`.
7. `FloorBuildContext` has `planGeometry` (undefined for a scene graph that was not derived from a project), `paint`, `materials`, and `nodesOf(kind)`. `buildFloorBuild` (`engine/scene-view/floor-build.ts`) makes one context for each build of a floor and hands it to every builder. A scene graph has `planGeometry`, one entry for each floor with a `floorId`.
8. The schema generator reads number limits from JSDoc tags on model fields (`@exclusiveMinimum 0`, `@minimum 0`, as in `core/model/roof.ts`), and a union by `kind` is in the schema today (`SurfaceTreatment`).
9. The last revision raise (commits 41f80e9dd and 1c4f8270d) is the model for cycle 2: the RED step added one codec test and changed the reminder case of `tests/format/schema-drift.test.ts`; the GREEN step changed `core/model/factories.ts`, `core/model/known-keys.json`, the two files of `core/format/generated/`, the new schema folder, `schema/README.md`, `core/index.ts`, and the model file.
10. `LengthField` (`editor/plan/length-field.tsx`) takes `onClear`; without it an empty entry is refused. `LiveLengthField` does not take it. A `LengthField` stores on Enter and when the field loses focus, and it stores nothing when its text still shows its value. `CommitOutcome` is `DispatchOutcome | void`: an `onCommitMm` or `onClear` that returns nothing has dispatched nothing, and the field then shows its value again (`editor/plan/use-length-entry.ts`). The "Head height" field of `editor/elements/bay/bay-inspector.tsx` is the model for `onClear`. The gutter fields (`editor/elements/roof/roof-gutter-fields.tsx`) are the model for a list with `Field` and a `select`. The opening inspector keys its fields on the id of the opening only, so nothing remounts when a value changes: a field follows its stored value, and a new field must do the same and copy no value into a state of its own.
11. `editor/plan/draw-opening.ts` has 283 of its 300 counted lines. The new model types have a file of their own.
12. `useOpeningLayer` (`editor/plan/use-opening-layer.ts`) has the session and the graph in its `deps`, so it can read the paint store without a change of `plan-view.tsx`.
13. Existing tests find the field of the opening's bottom with `getByLabelText(/sill height/i)` (`editor/plan/opening-inspector.test.tsx`). No label of this plan may match that pattern, which is one reason for "Sill thickness".
14. `applyOpeningPose` (`engine/scene/opening-motion.ts`) finds the object named `node.id` and turns or slides that whole object for a swing, fold, pivot, or slide door and for a crank or sliding window. Only a hung window moves single child meshes, and those must be direct children. Today that object is the group of `buildOpeningFill`, which sets `name` and `userData.entityId` to `node.id`. Anything added to that group moves with the leaf.
15. The near-wall fade takes the first object whose `userData.entityId` is the id of the opening node and fades every mesh below it (`privatizeEntityMaterials`, `engine/scene/near-wall-transparency.ts`). A click resolves to the nearest ancestor with a `userData.entityId` (`engine/scene/entity-id.ts`). `perNodeBuilder` sets `userData.entityId` only when the built object has none, and its default is the key of `node.element`, which is the bay for a facet window.
16. Counted lines against the limit of 300, from a script that skips blank and comment lines as the lint rule does: `core/scene/scene-graph.ts` 300 (full; no cycle after 4 touches it), `app/harness-environment.ts` 270, `core/commands/handlers/opening-commands.ts` 277.
17. `core/commands/handlers/opening-commands.ts` re-exports `SET_OPENING_PROJECTION`, `setOpeningProjection`, and `SetOpeningProjectionParams`. The structure test and the sample files read every opening command through that module (`import * as openings from './handlers/opening-commands'`).
18. The dispatcher turns a broken rule into a rejected outcome. Any other error from a handler is rolled back and thrown again as `Command "<type>" failed and was rolled back` (`core/commands/dispatcher.ts`). A rejection needs a `RuleName` (`core/model/rejection.ts`), and `core/commands/rule-breaking-samples.test.ts` has a type check that every rule name has a sample.
19. `scripts/story-coverage/story-coverage.test.ts` wants, for every `.tsx` under `app/`, `editor/`, or `bridge/` that exports a component, a story file with the same base name beside it, or an entry in `scripts/story-coverage/uncovered-components.ts`. The commit audit counts a `.stories.tsx` file as a test file, so it belongs to the RED commit.

## Review focus

1. A plan with no cladding and no stored setting looks exactly as before, in 3D and on the plan (cycles 6, 7, 9).
2. A stored `none` or `stone` holds whatever the cladding is, and absent follows it (cycles 4, 6).
3. No stone on a face toward a room, on a curved head (lintel), past a corner, across a neighbor opening, or above the wall top (cycles 5, 6).
4. A change of the rooms that makes a wall an inside wall removes the stones of its openings and rebuilds no other opening (cycle 7).
5. A save and a reload keep the setting; a file with a damaged setting is refused; an older plan opens unchanged (cycle 2).
6. The inspector stores nothing until the user changes a control, and emptying a size that is not stored stores nothing (cycle 8).
7. A door or a sash that moves leaves the stones where they are, and the stones fade with their wall (cycle 7).

---

## Cycle 1: the registry of sill and lintel sizes

**Test files:** new `core/registries/sills-and-lintels.test.ts`.

**Implementer may touch:** new `core/registries/sills-and-lintels.ts`, `core/index.ts`.

**Public signatures:**

```ts
export type SillOrLintelPart = 'sill' | 'lintel'

/** The sizes of a stone sill or lintel, in millimeters. */
export interface SillOrLintelSizes extends RegistryEntry {
  readonly part: SillOrLintelPart
  readonly name: string
  /** The vertical size of the stone. */
  readonly height: number
  /** How far the stone stands out from the outdoor face of the wall. */
  readonly projection: number
  /** How far the stone runs past each jamb. */
  readonly extension: number
}

export const SILL_AND_LINTEL_REGISTRY_VERSION = 1
export const builtinSillsAndLintels: Registry<SillOrLintelSizes>
/** The built-in stone of a part. */
export function stoneSizesFor(part: SillOrLintelPart): SillOrLintelSizes
```

**RED cases:**

- The registry has the version 1 and exactly the ids `stone-sill` and `stone-lintel`.
- `stoneSizesFor('sill')` is `stone-sill`: part `sill`, name "Stone sill", 135, 40, 50. `stoneSizesFor('lintel')` is `stone-lintel`: part `lintel`, name "Stone lintel", 203, 20, 100.
- Every entry has a height and a projection greater than 0 and an extension of 0 or more.

**Fixtures:** none.

**GREEN:** the form of `core/registries/gutter-liners.ts`. A comment says that the sizes are starting values for the owner to check and names ADR-0310.

**Commits:** `test: give a stone sill and a stone lintel their sizes from a registry` / `feat: give a stone sill and a stone lintel their sizes from a registry`

## Cycle 2: an opening stores a sill and a lintel

**Test files:** new `core/format/codec/encode-document-opening-sill-and-lintel.test.ts`, `tests/format/schema-drift.test.ts` (the reminder case only).

**Implementer may touch:** new `core/model/opening-sill-and-lintel.ts`, `core/model/types.ts` (the two fields and one import), `core/model/factories.ts` (the constant and its comment), `core/index.ts`, `schema/README.md`, and what `pnpm schema:generate` writes: `core/model/known-keys.json`, the two files of `core/format/generated/`, and the new `schema/19/revision-8/vernacular.schema.json`.

**Public signatures:**

```ts
// core/model/opening-sill-and-lintel.ts
/** No sill, or no lintel, whatever the cladding of the wall is. */
export interface NoSillOrLintel {
  kind: 'none'
}

/** A stone sill or lintel. A size that is absent comes from the registry (ADR-0310). */
export interface StoneSillOrLintel {
  kind: 'stone'
  /** @exclusiveMinimum 0 */
  height?: number
  /** @exclusiveMinimum 0 */
  projection?: number
  /** @minimum 0 */
  extension?: number
}

export type OpeningSill = NoSillOrLintel | StoneSillOrLintel
export type OpeningLintel = NoSillOrLintel | StoneSillOrLintel

// core/model/types.ts: Opening gains
//   /** The sill below the opening. Absent: it follows the cladding of the wall (ADR-0310). */
//   sill?: OpeningSill
//   /** The lintel above the opening. Absent: it follows the cladding of the wall (ADR-0310). */
//   lintel?: OpeningLintel
```

**RED cases,** in the form of `core/format/codec/encode-document-roof-gutter.test.ts`, with `failureKindOf`, `valueOf`, and `writtenDocument` of `tests/format/schema-revision-test-support.ts`:

- A window with `sill: { kind: 'stone', height: 150, projection: 45, extension: 60 }` and `lintel: { kind: 'none' }` survives encode and decode with equal values.
- A window with `sill: { kind: 'stone' }` survives, and the written document has no size key on it.
- An opening with neither field is written with neither key.
- `CURRENT_SCHEMA_REVISION` is at least the local constant `REVISION_WITH_SILLS_AND_LINTELS = 8`.
- `it.each`: each damage is refused with `'format-rules'`: a `kind` of `brick`, a missing `kind`, a `height` of 0, a `projection` of 0, an `extension` of -1, a `height` that is a string, and an unknown key `width` on the sill. The same list on the lintel.
- `tests/format/schema-drift.test.ts`: the reminder case becomes `'is revision 8 while the version is 19'`.

**Fixtures:** none. `createOpening` does not take the new fields; tests spread them onto its result.

**GREEN:** add the model file and the two fields, raise `CURRENT_SCHEMA_REVISION` and add one sentence to its comment, run `pnpm schema:generate`, add one sentence to the revision list of `schema/README.md`, export the types from `core/index.ts`. Commit the generated files as they come. If the generator does not refuse the unknown key, check how `RoofGutter` does it and follow that; do not write a hand check in the codec.

**Commits:** `test: pin that an opening with a sill and a lintel validates, round-trips, and refuses a damaged one` / `feat: store a sill and a lintel on an opening`

## Cycle 3: a command sets the sill or the lintel of an opening

**Test files:** new `core/commands/handlers/opening-sill-or-lintel.test.ts`, and the sweeps below.

**Implementer may touch:** new `core/commands/handlers/opening-sill-or-lintel-command.ts`, `core/commands/handlers/opening-commands.ts` (the import, the entry of `OpeningCommands`, the registration, and a re-export of `SET_OPENING_SILL_OR_LINTEL`, `setOpeningSillOrLintel`, and the params type, as for the projection command; nothing else, the file is long), `core/model/opening-length-rules.ts`, `core/index.ts`.

**Public signatures:**

```ts
export const SET_OPENING_SILL_OR_LINTEL = 'floor/set-opening-sill-or-lintel'

/** One part of an opening and its new setting; `null` makes the part follow the cladding again. */
export type OpeningSillOrLintelChange =
  | { part: 'sill'; value: OpeningSill | null }
  | { part: 'lintel'; value: OpeningLintel | null }

export interface SetOpeningSillOrLintelParams {
  floorId: string
  openingId: string
  change: OpeningSillOrLintelChange
}

export function setOpeningSillOrLintel(
  floorId: string,
  openingId: string,
  change: OpeningSillOrLintelChange,
): Command<typeof SET_OPENING_SILL_OR_LINTEL, SetOpeningSillOrLintelParams>
```

Take the exact return type from `setOpeningProjection` in `core/commands/handlers/opening-projection-command.ts`; that file is the model for the whole command.

**RED cases,** in the form of `core/commands/handlers/opening-projection.test.ts`:

- `{ part: 'sill', value: { kind: 'stone', height: 150 } }` stores exactly that on the opening, and the lintel stays absent. The same for the lintel.
- `{ kind: 'none' }` is stored. `null` removes the field, so the opening has no such key.
- A value with a size that is `undefined` is stored without that key.
- One dispatch is one undo step, and undo gives back the earlier opening.
- Only the named opening changes.
- Refused, with the project unchanged: an opening that is not on the floor; a `height` of 0, of -5, of `NaN`, and of more than `MAX_LENGTH_MM`; the same for `projection`; an `extension` of -1 and of more than `MAX_LENGTH_MM`.
- A `kind` that is neither `none` nor `stone` (cast in the test) is a fault and not a rejection: the dispatch throws (`toThrow(/rolled back/)`, as in `core/commands/handlers/room-commands.test.ts`) and the project is unchanged. It gets no rule name, so do not read it with `refusalOf` or `rejectionOfOutcome` (fact 18).
- An `extension` of 0 is stored.
- The description of the command names the part: "Set sill" and "Set lintel".

**Sweeps in the same RED step:**

- `core/commands/project-command-map-structure.test.ts`: the new type in the sorted list of opening command types, and the creator in the `expectTypeOf` list.
- `core/commands/testing/floor-command-samples.ts`: one sample. The file has 297 of its 300 counted lines, and the sample does not fit on one line, so move `OPENING_SAMPLES`, with the constants that only it uses, to a new `core/commands/testing/opening-command-samples.ts`, as `bay-command-samples.ts` does. `floor-command-samples.ts` imports the list and spreads it as before.
- `core/commands/testing/rule-breaking-samples.ts`: one `site` each for the height and the projection (positive) and the extension (not negative), in the form of the `'set opening projection'` entry.
- `core/commands/testing/other-rule-samples.ts` and `core/commands/handlers/opening-not-on-floor.test.ts`: the new command among those that refuse an opening that is not on the floor.
- These files read the command through `opening-commands.ts`, as they read the projection command (fact 17). No new rule name is added, so `core/model/rejection.ts` does not change.

**GREEN:** the handler finds the opening with `requireOpening`, checks the sizes with `assertPositiveLength` and `assertNonNegativeLength` (labels "Height", "Projection", "Extension"), builds a clean value with only the keys that are set, and writes it with `mapTargetFloor`. A `kind` that is neither `none` nor `stone` throws a plain `Error`, which the dispatcher rolls back and throws again; the types rule that value out, so it gets no rule name. `opening-commands.ts` re-exports the constant, the creator, and the params type beside those of the projection command. A facet window of a bay is not in `floor.openings`, so it is refused as not on the floor.

**Commits:** `test: set the sill or the lintel of an opening with one command` / `feat: set the sill or the lintel of an opening with one command`

## Cycle 4: which parts an opening has

**Test files:** new `core/scene/opening-stone-choice.test.ts`, `core/scene/scene-graph-deriver-parity.test.ts` (one more sample), and the node cases in `core/scene/opening-projection.test.ts` or a new `core/scene/opening-node-sill-and-lintel.test.ts`.

**Implementer may touch:** new `core/scene/opening-stone-choice.ts`, `core/scene/scene-graph.ts` (`export interface OpeningSceneNode extends ElementSceneNode, Pick<Opening, 'sill' | 'lintel'>`, which adds no field line and no import, and two spreads in `deriveOpeningNode`), `core/index.ts`. The file has all of its 300 counted lines after this cycle, and the wall top work also adds a field to it. The branch that lands second moves `OpeningSceneNode` or `deriveOpeningNode` to a module of its own and re-exports it from `scene-graph.ts`.

**Public signatures:**

```ts
// core/scene/scene-graph.ts: OpeningSceneNode gains the optional `sill` and `lintel` of the
// model, with their types and comments, through its `extends` clause. Absent: the part
// follows the cladding.
export interface OpeningSceneNode extends ElementSceneNode, Pick<Opening, 'sill' | 'lintel'> {
  // the fields of today, unchanged
}

// core/scene/opening-stone-choice.ts
export interface StoneSize {
  readonly height: number
  readonly projection: number
  readonly extension: number
}

/** The stone parts of an opening with their sizes; an absent part is not stone. */
export interface OpeningStoneChoice {
  readonly sill?: StoneSize
  readonly lintel?: StoneSize
}

/** Whether an opening of this type can have a lintel: its head is flat (ADR-0310, decision 4). */
export function openingTakesLintel(typeId: string): boolean

/**
 * The stone parts of an opening. `masonry` says whether its outdoor face draws a brick or
 * stone cladding, which decides the parts with no stored setting.
 */
export function openingStoneChoice(
  opening: Pick<OpeningSceneNode, 'type' | 'sill' | 'lintel'>,
  masonry: boolean,
): OpeningStoneChoice
```

**RED cases.** "Registry sizes" are those of cycle 1.

| Opening                                                                        | `masonry` | Choice                                           |
| ------------------------------------------------------------------------------ | --------- | ------------------------------------------------ |
| `double-hung-window`, nothing stored                                           | true      | sill and lintel, registry sizes                  |
| the same                                                                       | false     | empty                                            |
| `single-swing-door`, nothing stored                                            | true      | lintel only                                      |
| `cased-opening`, nothing stored                                                | true      | lintel only                                      |
| window, `sill: { kind: 'none' }`                                               | true      | lintel only                                      |
| window, `lintel: { kind: 'none' }`                                             | true      | sill only                                        |
| window, `sill: { kind: 'stone' }`                                              | false     | sill only, registry sizes                        |
| window, `sill: { kind: 'stone', height: 150 }`                                 | false     | sill 150 high, registry projection and extension |
| window, `lintel: { kind: 'stone', height: 250, projection: 30, extension: 0 }` | true      | that lintel, and the registry sill               |
| door, `sill: { kind: 'stone' }`                                                | false     | sill only                                        |
| `arched-window`, `round-top-window`, `lancet-window`, nothing stored           | true      | sill only                                        |
| `arched-window`, `lintel: { kind: 'stone' }`                                   | true      | sill only                                        |
| a type id that the registry does not know                                      | true      | sill and lintel                                  |

- `openingTakesLintel` is true for the rectangular types and the unknown id, and false for the three curved types.
- The node of an opening with a stored `sill` and `lintel` carries both, equal to the stored values. The node of an opening with neither has neither key. A facet window of a bay has neither.
- `scene-graph-deriver-parity.test.ts`: a project whose window has a stored sill gives equal graphs from the deriver and from a fresh derive, and a change of the sill through the command of cycle 3 gives a new opening node with the new value.

**Fixtures:** none expected. A test that compares a whole opening node with `toEqual` keeps passing, because the new keys are absent when nothing is stored.

**GREEN:** `openingKindOfType` tells a door from a window; `builtinElementTypes` gives `scene3D.voidContour`. A part is stone when its stored kind is `stone`, or when it is absent and `masonry` is true and the type gives that part by default. The lintel is dropped last when `openingTakesLintel` is false. In `deriveOpeningNode`, spread each part only when it is stored, so that a node with nothing stored has neither key.

**Commits:** `test: decide the stone sill and lintel of an opening from its setting and its type` / `feat: decide the stone sill and lintel of an opening from its setting and its type`

## Cycle 5: the box of each stone

**Test files:** new `core/scene/opening-stone-boxes.test.ts`.

**Implementer may touch:** new `core/scene/opening-stone-boxes.ts`, `core/index.ts`.

**Public signatures:**

```ts
/**
 * One stone as a box in the frame of its opening: `along` from the center of the opening along
 * the wall, `up` from the floor line, and `across` from the centerline of the wall along the
 * normal of the opening. All in millimeters.
 */
export interface OpeningStone {
  readonly part: SillOrLintelPart
  readonly along: OpeningFillExtent
  readonly up: OpeningFillExtent
  readonly across: OpeningFillExtent
}

/** What the wall allows around one opening. */
export interface OpeningStoneSite {
  /** The side of the wall that takes the stones; `left` is the side the normal points to. */
  readonly side: 'left' | 'right'
  /** The ends of the outdoor face, along the wall from the center of the opening. */
  readonly reach: OpeningFillExtent
  /** The lowest top of the wall above the opening, up from the floor line. */
  readonly topMm: number
  /** The other openings of the same host wall. */
  readonly neighbors: readonly OpeningSceneNode[]
}

/** The stones of an opening, the sill first; a part that the wall leaves no room for is left out. */
export function openingStoneBoxes(
  node: OpeningSceneNode,
  choice: OpeningStoneChoice,
  site: OpeningStoneSite,
): OpeningStone[]
```

**RED cases.** The window `W` is a hand-built node: center (3000, 0), `along` (1, 0), `normal` (0, 1), width 1000, height 1200, `sillHeight` 900, `hostThickness` 100. The choice is the registry sill (135, 40, 50) and lintel (203, 20, 100). The plain site is `side: 'right'`, `reach` -3000 to 3000, `topMm` 2438, no neighbors. A neighbor is `W` with another id and the changes named; "at +1060" means a center at (4060, 0).

| Case                                                                     | Sill                                                | Lintel                                                |
| ------------------------------------------------------------------------ | --------------------------------------------------- | ----------------------------------------------------- |
| The plain site                                                           | along -550 to 550, up 765 to 900, across -90 to -50 | along -600 to 600, up 2100 to 2303, across -70 to -50 |
| `side: 'left'`                                                           | across 50 to 90                                     | across 50 to 70                                       |
| `hostThickness` 300                                                      | across -190 to -150                                 | across -170 to -150                                   |
| `reach` -520 to 3000                                                     | along -520 to 550                                   | along -520 to 600                                     |
| `reach` -3000 to 500 (the face ends at the jamb)                         | along -550 to 500                                   | along -600 to 500                                     |
| A neighbor like `W` at +1060 (gap 60, middle at 530)                     | along -550 to 530                                   | along -600 to 530                                     |
| The same neighbor at -1060                                               | along -530 to 550                                   | along -530 to 600                                     |
| A neighbor like `W` at +1000 (the voids touch)                           | along -550 to 500                                   | along -600 to 500                                     |
| A neighbor at +1060 with `sillHeight` 2150 and height 200                | as the plain site                                   | along -600 to 530                                     |
| A neighbor at +1060 with `sillHeight` 0 and height 700                   | as the plain site                                   | as the plain site                                     |
| A neighbor at +2000 like `W` (gap 1000)                                  | as the plain site                                   | as the plain site                                     |
| A neighbor at 0 with `sillHeight` 2150 and height 250 (a transom)        | as the plain site                                   | left out                                              |
| A neighbor at +400, width 400, `sillHeight` 500, height 300 (below)      | left out                                            | as the plain site                                     |
| `topMm` 2250                                                             | as the plain site                                   | up 2100 to 2250                                       |
| `topMm` 2200 (less than half of 203 remains)                             | as the plain site                                   | left out                                              |
| `topMm` 2100                                                             | as the plain site                                   | left out                                              |
| A choice with a sill only                                                | as the plain site                                   | not in the result                                     |
| An empty choice                                                          | the result is empty                                 |                                                       |
| A door: `sillHeight` 0, height 2032, a choice with both parts            | up -135 to 0                                        | up 2032 to 2235                                       |
| `W` turned: `along` (0, 1), `normal` (-1, 0), a neighbor at (3000, 1060) | along -550 to 530                                   | along -600 to 530                                     |
| A sill with sizes 150, 45, 0                                             | along -500 to 500, up 750 to 900, across -95 to -50 |                                                       |

- The result lists the sill before the lintel.
- Compare numbers with `toBeCloseTo`; the turned case must not depend on the plan axes.

**Fixtures:** none.

**GREEN:** build the plain box of each part. The place of a neighbor along the wall is the dot product of `neighbor.center - node.center` with `node.along`. A neighbor counts for a part when its void (`sillHeight` to `sillHeight + height`) overlaps the `up` band of the part with a length greater than 0. If such a neighbor overlaps the width of this opening along the wall, the part is left out. A neighbor beside this opening also counts when the neighbor's own stone would be level: extend its void by the height of its own stone of the same part, `openingStoneChoice(other, true)[part]?.height ?? 0` (`true` counts a part that follows the cladding as stone), up for a lintel and down for a sill, before the overlap test. The test for a neighbor directly above or below keeps the bare void. A neighbor beside the opening that counts lies on one side, and the box ends at the middle of the gap between the two jambs on that side, and not before the own jamb. Then cut `along` to `reach` and the top of the lintel to `topMm`. Drop a lintel with less than half of its height left, and any part with no length left. Keep each rule in a small function; the complexity limit is 10.

**Commits:** `test: shape a stone sill and lintel as boxes that the wall and the neighbor openings cut` / `feat: shape a stone sill and lintel as boxes that the wall and the neighbor openings cut`

## Cycle 6: the stones of a story follow the cladding of the outdoor face

Needs the cladding registry of `feat/clad-an-exterior-wall` (see "Order with the other lanes").

**Test files:** new `core/scene/opening-stones.test.ts`.

**Implementer may touch:** new `core/scene/opening-stones.ts`, `core/index.ts`.

**Public signatures:**

```ts
/** Whether a cladding of this material makes the sill and the lintel stone (ADR-0296, decision 12). */
export function isMasonryMaterial(material: CladdingMaterial): boolean

/** What the stones of one story are found from. */
export interface OpeningStoneInput {
  readonly floorId: string
  readonly walls: readonly WallSceneNode[]
  readonly openings: readonly OpeningSceneNode[]
  readonly faces: readonly OutdoorFace[]
  readonly paint: Project['paint']
}

/** The sill and lintel of one opening that has an outdoor face at its center. */
export interface OpeningStoneState {
  /** The side of the host wall that takes the stones. */
  readonly side: 'left' | 'right'
  /** Whether that face draws a brick or stone cladding. */
  readonly masonry: boolean
  readonly choice: OpeningStoneChoice
  readonly stones: readonly OpeningStone[]
}

/**
 * The state of every opening of a story that has an outdoor face at its center, by the id of
 * the opening node. An opening with no such face has no entry.
 */
export function openingStoneStates(input: OpeningStoneInput): ReadonlyMap<string, OpeningStoneState>

/** The same for every story of a scene graph that has its plan geometry. */
export function openingStoneStatesOfGraph(
  graph: SceneGraph,
  paint: Project['paint'],
): ReadonlyMap<string, OpeningStoneState>
```

**RED cases.** Build one project for each case and derive it with `deriveSceneGraph(project, BUILTIN_ELEMENT_KINDS)`; call `openingStoneStatesOfGraph`, and in two cases also `openingStoneStates` with `outdoorFaces` of the plan geometry, to pin that they agree. The house is `HOUSE_WALLS` of `core/scene/outdoor-faces-test-support.ts`: 6000 by 4000 mm, walls 100 mm thick, drawn counterclockwise, so `right` is outdoors. The window `w` is a `double-hung-window` on `south` at position 3000. "Brick story" means a paint store with `treatmentForPattern` (`core/registries/surface-patterns.ts`) of the cladding `coursed-stone` under the key of `{ kind: 'story-exterior', floorId }`.

- `isMasonryMaterial` is true for `brick` and `stone` and false for `stucco` and `wood`.
- Brick story: `w` has `side: 'right'`, `masonry: true`, and the sill and lintel of the plain site of cycle 5, with `reach` -3000 to 3000.
- When the base has #1410: a `brick-running-bond` story gives the same. Until then this case is left out.
- `clapboard` story, `stucco` story, a solid color under the story key, a tiled image under the story key, and no paint at all: `masonry: false`, an empty choice, no stones. The entry exists, because the face is outdoors.
- Brick story and the wall's own `clapboard` (under `exteriorRegionRef('south', 'right')`): `masonry: false`. The other way around (clapboard story, the wall's own brick): `masonry: true`.
- Brick under the whole-side `wall-face` key of `south` `right` and nothing else: `masonry: true`, since the face draws that entry last in its list.
- Brick on the story of another floor: `masonry: false`.
- A stored `sill: { kind: 'none' }` under brick: lintel only. A stored `lintel: { kind: 'stone' }` with no paint: lintel only, `masonry: false`.
- A door on `south` under brick: lintel only.
- `south` drawn the other way (from (6000, 0) to (0, 0)): `side: 'left'`, and the `across` values are greater than 0.
- A partition from (3000, 0) to (3000, 4000) with a door, brick story: no entry for the door, also with a stored `stone` on both parts.
- A neighbor room on the east wall from y 1000 to 3000 (as in the outdoor face cases): a window on `east` at position 2000 has no entry. A window at position 500, width 900, has the ends of the remaining face as its `reach` (-500 to 500 when that face runs from 0 to 1000), and its lintel is cut to that reach and not 550 long on each side.
- A window 50 mm from the corner (position 550, width 1000): its lintel ends at the corner end of the face (along -550 when the face starts at 0) and not at -600.
- Two windows on `south` at 2470 and 3530, width 1000: the stones of both end at the middle of the gap, and those of the first are those of the neighbor case of cycle 5.
- A window with `sillHeight` 1200 and height 1200 in a wall 2438 high: no lintel (38 mm left), the sill stays.
- Openings that the wall top cuts off (ADR-0320, rule 5), in the wall 2438 high: a window with `sillHeight` 1500 and height 1200 has the sill and no lintel. A window with `sillHeight` 2438 has an entry with its choice and no stones.
- Openings that a wall no longer has room for (ADR-0320, rules 2 to 4): a window with the stored position 7000 on the 6000 long `south`, width 1000, is drawn at 5500. Its `reach` is -5500 to 500, and its stones end at the corner. The stored position -500 gives the drawn place 500 in the same way. Two windows `w1` and `w2` drawn at one place each keep both stones.
- A wall that stands free in the yard of a house, with an opening that faces `positive`: `side: 'right'`. With `orientation.facing: 'negative'`: `side: 'left'`.
- `houseFloor([southBay()])` of `core/bay/bay-house-test-support.ts` with a brick story: each facet window has an entry on `right`, and its stones lie within the facet (`along` within the ends of the facet face).
- A graph with no `planGeometry`: an empty map.
- The map of a story does not depend on the order of `openings`.

**Note on the cut top.** The base branch has no cut top, so `topMm` is `wallTopOf(node)` and the coordinator files the follow-up. If `WallSceneNode.topCut` of ADR-0297 is on the base when this cycle starts, add one case: a window under a sloped cut gets a lintel only up to the lowest height of the cut over the lintel's span at the outdoor face. The field holds convex pieces of the plan with the heights of the roof above the floor and is absent on a wall that no roof cuts.

**Fixtures:** none on other tests.

**GREEN:** for each opening node with a `hostWallId`, find its wall node (fact 2), measure the center with `distanceAlongWall`, and ask `outdoorFaceAt` for each side. One outdoor side is the side. With two, take the side away from `roomSide ?? orientation.facing` (`positive` is `left`). With none, skip the opening. `masonry` is true when `paint[surfaceKey(surfaceDrawnAs(paint, outdoorFaceDrawList(wallId, side, floorId)))]` is a `pattern` treatment whose `patternId` is in `builtinCladdingPatterns` (`getEntry`) with a masonry `material`. The site of cycle 5 gets `reach` from the face (its ends minus the place of the center), `topMm` from `wallTopOf(node)`, and the other opening nodes with the same `hostWallId`. An opening with `heightBelowWallTop(node)` of 0 or less gets no stones and is no neighbor of another, because the wall draws nothing of it. `openingStoneStatesOfGraph` groups the walls and openings of the graph by `floorId`, takes `outdoorFaces` of each entry of `graph.planGeometry`, and joins the maps.

**Commits:** `test: give an opening a stone sill and lintel when its outdoor face is brick or stone` / `feat: give an opening a stone sill and lintel when its outdoor face is brick or stone`

## Cycle 7: the 3D view builds the stones and follows a change of the face

**Test files:** new `engine/scene/opening-stone-builder.test.ts`, new `engine/scene-view/scene-view-opening-stones.test.ts`, `engine/materials/role-appearance-roof.test.ts` (one more row).

**Implementer may touch:** new `engine/scene/opening-stone-builder.ts`, `engine/scene/opening-fill-builder.ts` (to share the box helper only), `engine/scene-view/opening-element-builder.ts`, `engine/materials/material-provider.ts`, `engine/materials/role-appearance.ts`, `engine/index.ts` if the key is exported there.

**Public signatures:**

```ts
// engine/materials/material-provider.ts: SurfaceRole gains 'stoneTrim'

// engine/scene/opening-stone-builder.ts
/** `userData` key of a stone mesh; its value is 'sill' or 'lintel'. */
export const OPENING_STONE_PART_KEY = 'openingStonePart'

/** One mesh for each stone of an opening, in world coordinates. */
export function buildOpeningStones(
  node: OpeningSceneNode,
  stones: readonly OpeningStone[],
  materials: MaterialProvider,
): THREE.Mesh[]

// engine/scene-view/opening-element-builder.ts: `openingBuilder` keeps its name and type.
```

**RED cases:**

- `buildOpeningStones` with `W` and the two plain boxes of cycle 5: two meshes, with `userData[OPENING_STONE_PART_KEY]` `sill` and `lintel`, each with the material that the provider gives for the role `stoneTrim` (read it with `RecordingProvider`). The bounding box of the sill mesh is the box of cycle 5 through `planToWorld`: plan x 2450 to 3550, plan y -90 to -50, height 765 to 900. No stones gives an empty array.
- The role `stoneTrim` has the color `0xd9d2c0` and is double sided (one more row in the table of `role-appearance-roof.test.ts`).
- Scene view, with one `createSceneGraphDeriver` for every graph of a case, in the form of `engine/scene-view/scene-view-outdoor-faces.test.ts` of the outdoor face work:
  - A brick story: the object of the window holds the fill group and two stone meshes beside it. The fill group is the object that `getObjectByName(node.id)` finds from the root, it has the children of today, and no stone is below it. The same house with a clapboard story, and with no paint: the object of the window is the fill group itself, with the structure of today and no stone mesh. The helper `paintOn` of `engine/scene/outdoor-wall-faces-test-support.ts` stores a solid color, so build the paint here with `treatmentForPattern`.
  - A click target: a stone mesh is a descendant of the object whose `userData.element` is the opening, and `entityIdOf` of the stone mesh and of a fill mesh is the id of the opening node.
  - After `applyOpeningPose` with `primary: 1` on a brick-clad swing door (`single-swing-door`), pocket door (`pocket-door`), and casement window (`casement-window`), the bounding box of each stone is unchanged and the leaf or sash has moved.
  - A brick-clad `double-hung-window` with `lower: 1`: the lower sash has moved and the stones have not.
  - The stones fade with their host wall: after `enrollNearWallTargets` on the assembled root and an update with the camera outside that wall, each stone is faded like the fill of the same window (`isFaded` of `engine/scene/near-wall-transparency-test-support.ts` reads it). The same holds for a facet window of a bay under a brick story (`houseFloor([southBay()])`).
  - The paint changes from clapboard to brick: the window gets its stones.
  - A room is drawn against the outside of the window's wall, so that the face at the window is no longer outdoors, with the paint unchanged: the stones of that window go, and the object of a window on another wall is the same object as before.
  - A second window is placed 60 mm beside the first: the object of the first is rebuilt with shorter stones.
  - A stored `none` on both parts under brick: no stone mesh.
  - A scene graph with no `planGeometry` (a hand-built graph): fill only, and no error.
- `surfaceTableOf` of the object of an opening lists no surface for a stone; a stone is not paintable.

**Fixtures:** if a test counts the children of an opening object in a house with a masonry cladding, it changes here. None is known; `engine/scene-view/opening-element-builder.test.ts` uses no cladding. The motion tests and their support (`engine/scene/opening-motion-test-support.ts`, `bridge/react/use-opening-motion-floors-test-support.tsx`) find the group by its name and need no change.

**GREEN:** split `boxPositions` of the fill builder into a part that takes the extents, export it, and build each stone from it with `computeVertexNormals`, as the fill parts are built. Add `STONE_TRIM_COLOR` and the role entry in `ROLE_MATERIAL_PARAMETERS`, double sided like `leaf` (fact 4). In the element builder, compute `openingStoneStates` once for each `FloorBuildContext` (a `WeakMap` by the context object; one context serves one build of a floor, fact 7). The input is `context.nodesOf('wall')`, `context.nodesOf('opening')`, `outdoorFaces(context.planGeometry)`, `context.paint`, and `node.floorId`. With no stones, `build` returns the group of `buildOpeningFill` as today. With stones, it returns an outer group that holds that fill group, unchanged and still the only object named `node.id`, and the stone meshes beside it. The outer group has no name and sets `userData.entityId = node.id` itself. The near-wall fade looks up the first object with that id, and the default in `perNodeBuilder` would be the id of the bay for a facet window (facts 14 and 15). Do not add a stone to the fill group: a door would carry it along. `stamp` returns a string of the stones of the node (`JSON.stringify`, or an empty string), so that fact 6 holds.

**Commits:** `test: build the stone sill and lintel of an opening in 3D and follow its outdoor face` / `feat: build the stone sill and lintel of an opening in 3D and follow its outdoor face`

## Cycle 8: the opening inspector sets the sill and the lintel

**Test files:** new `editor/elements/opening/opening-sill-and-lintel-fields.test.tsx`, and new `editor/elements/opening/opening-sill-and-lintel-fields.stories.tsx` in the same RED commit.

**Implementer may touch:** new `editor/elements/opening/opening-sill-and-lintel-fields.tsx`, `editor/elements/opening/opening-inspector.tsx`. Not the story file, and not `scripts/story-coverage/uncovered-components.ts`: the story covers the new component (fact 19).

**Public signatures:**

```ts
// editor/elements/opening/opening-sill-and-lintel-fields.tsx
export interface OpeningSillAndLintelFieldsProps {
  floorId: string
  opening: Opening
  units: UnitSystem
  /** The sill and lintel of the opening on its outdoor face; absent when it has no such face. */
  state: OpeningStoneState | undefined
  dispatch: (command: ProjectCommand) => CommitOutcome
}

/** The "Sill" and "Lintel" lists of an opening, and the sizes of each part that is stone. */
export function OpeningSillAndLintelFields(
  props: OpeningSillAndLintelFieldsProps,
): ReactElement | null
```

**Story.** The story file has the title `Editor/Elements/OpeningSillAndLintelFields`, the decorators `atInspectorPanelWidth` and `inEditorSession`, and one story, "With a stone sill and lintel": a `double-hung-window` with nothing stored, metric units, a `dispatch` of `fn()`, and the hand-built state `{ side: 'right', masonry: true, choice: openingStoneChoice(window, true), stones: [] }`. Its play function checks that both lists show "Follow the cladding (stone)" and that "Sill thickness" and "Lintel height" show the registry sizes. `editor/elements/roof/roof-gutter-fields.stories.tsx` is the model. `opening-inspector.stories.tsx` does not change.

**Public surface.** The test renders `OpeningInspector` with `ElementInspectorProps`, as `opening-projection-field.test.tsx` does, with a `dispatch` that applies commands to a project and renders again.

| Control      | Kind   | Id                                                          | Label                                                    |
| ------------ | ------ | ----------------------------------------------------------- | -------------------------------------------------------- |
| Sill list    | select | `opening-sill-<opening id>`                                 | "Sill"                                                   |
| Lintel list  | select | `opening-lintel-<opening id>`                               | "Lintel"                                                 |
| Sill sizes   | length | `opening-sill-height-<id>`, `-projection-`, `-extension-`   | "Sill thickness", "Sill projection", "Sill extension"    |
| Lintel sizes | length | `opening-lintel-height-<id>`, `-projection-`, `-extension-` | "Lintel height", "Lintel projection", "Lintel extension" |

Each list has three entries with the values `follow`, `none`, and `stone`. Their texts are "Follow the cladding (stone)" or "Follow the cladding (none)", "None", and "Stone".

**RED cases:**

- A window in an outer wall with no paint: both lists show, each on "Follow the cladding (none)", and no size field shows.
- The same under a brick story: both on "Follow the cladding (stone)", and the six size fields show the registry sizes in the units of the project.
- A door under a brick story: the sill list is on "Follow the cladding (none)" and the lintel list on "Follow the cladding (stone)".
- Choosing "None" on the sill list dispatches `setOpeningSillOrLintel` with `{ part: 'sill', value: { kind: 'none' } }`; the list then shows "None" and the three sill fields are gone. "Stone" dispatches `{ kind: 'stone' }`. "Follow the cladding" dispatches `null`.
- Choosing "Stone" keeps no size of an earlier stored stone, and choosing the entry that is already shown dispatches nothing.
- A size field stores on Enter and when it loses focus (fact 10). "Entering" below means typing and then pressing Enter; one case stores by leaving the field.
- Entering 150 mm in "Sill thickness" while the list is on "Follow the cladding (stone)" stores `{ kind: 'stone', height: 150 }`, and the list then shows "Stone".
- Entering a projection on a stored `{ kind: 'stone', height: 150 }` keeps the height.
- Clearing "Sill thickness" on `{ kind: 'stone', height: 150, projection: 45 }` stores `{ kind: 'stone', projection: 45 }`, and the field shows 135 mm again.
- Clearing a size field while nothing is stored for the part dispatches nothing. The list stays on "Follow the cladding (stone)" and the field shows the registry size again. The same holds on a stored stone that has no such size: clearing "Sill projection" on `{ kind: 'stone', height: 150 }` dispatches nothing and the stored value is unchanged. Test both by Enter and by leaving the field.
- A thickness of 0 is refused with the message of the command, and the stored value is unchanged.
- An `arched-window`: no lintel list and no lintel field; the sill list shows.
- A door in a partition between two rooms: neither list shows.
- After an undo of a size, the field shows the earlier value.
- Rendering the inspector dispatches nothing.

**Fixtures:** none expected in other inspector tests (fact 13). A test that counts the comboboxes of the opening inspector for an outer wall changes here; check `editor/plan/opening-inspector.test.tsx` and `editor/elements/opening/opening-inspector-beside-a-bay.test.tsx`.

**GREEN:** the new component takes the floor id, the opening, the units, `dispatch`, and the state of the opening from `openingStoneStatesOfGraph(graph, project.paint)` (in a `useMemo` in the inspector, by the graph and the paint). It is the exported `OpeningSillAndLintelFields` of the signatures above. It renders nothing without a state. The lists are `Field` with a `select`, as `LinerField` in `roof-gutter-fields.tsx`. The size fields are `LengthField` with `onCommitMm` and `onClear`, as `ProjectionField` uses it, shown for a part that is in `state.choice`; their values come from the choice, which already has the registry sizes filled in. `onCommitMm` stores `{ kind: 'stone' }` with the sizes that are stored today and the new one. `onClear` dispatches the stored value without that size only when the part has a stored stone with that size. In every other case it dispatches nothing and returns nothing, which is the unchanged outcome of a `CommitOutcome` (fact 10), so a part that follows the cladding keeps following it. `OpeningInspector` adds the component after `ProjectionField` in its `Stack`. Keep each function under 40 lines: one component for a part, used twice.

**Commits:** `test: set the sill and the lintel of an opening in its inspector` / `feat: set the sill and the lintel of an opening in its inspector`

## Cycle 9: the plan draws the sill

**Test files:** new `core/scene/opening-stone-outline.test.ts`, `editor/plan/drawable-openings.test.ts`, `editor/plan/draw-opening.test.ts`.

**Implementer may touch:** `core/scene/opening-stone-boxes.ts`, `core/index.ts`, `editor/plan/draw-opening.ts`, `editor/plan/drawable-openings.ts`, `editor/plan/use-opening-layer.ts`, `editor/plan/bay-plan-symbol.stories.tsx` (only if the new parameter is not optional).

**Public signatures:**

```ts
// core
/**
 * The outline of a stone on the plan, as four points: at the face of the wall at one end, out
 * by the projection, along to the other end, and back to the face. It is open at the face.
 */
export function openingStoneOutline(node: OpeningSceneNode, stone: OpeningStone): Point[]

// editor/plan/draw-opening.ts: DrawableOpening gains
//   /** The outline of the stone sill outside the wall face, when the opening has one. */
//   sill?: readonly Point[]

// editor/plan/drawable-openings.ts
export function toDrawableOpenings(
  openings: readonly OpeningSceneNode[],
  selectedIds: ReadonlySet<string>,
  stones?: ReadonlyMap<string, OpeningStoneState>,
): DrawableOpening[]
```

**RED cases:**

- `openingStoneOutline` of `W` and its plain sill (cycle 5): (2450, -50), (2450, -90), (3550, -90), (3550, -50). On `side: 'left'`: y 50 and 90. For the turned `W`, the same in its own frame.
- `toDrawableOpenings` with a map that has a sill for one window: that drawable has `sill` with the four points, and the others have no `sill` key. A state with a lintel only gives no `sill`. Without the map the result is as today.
- `drawOpening` with a `sill`: the canvas gets one open polyline through the four points in screen coordinates, with the ink and the width of the projection box of a garden window (`editor/plan/draw-plan-garden-window.test.ts` shows how to read the strokes). Without `sill` the calls are those of today.
- A selected window draws its sill and its selection highlight.

**Fixtures:** none; the third parameter is optional.

**GREEN:** `openingStoneOutline` goes beside the boxes. `drawProjectionBox` becomes a stroke of an outline that both the projection box and the sill use (fact 11: at most a few lines more; if the file passes 300 counted lines, move the two strokes to a new `editor/plan/draw-opening-outlines.ts` in the refactor commit). `useOpeningLayer` computes `openingStoneStatesOfGraph(graph, session.getProject().paint)` in a `useMemo` and passes it on. The lintel is above the cut plane and is not drawn. `drawPlan` draws the strip of the wall finish (ADR-0315) before the openings, so the outline of the sill lies over the strip and the strip needs no gap for it.

**Commits:** `test: draw the stone sill of an opening on the plan` / `feat: draw the stone sill of an opening on the plan`

## Cycle 10: a house in brick below and clapboard above for the scene harness

Needs `brick-running-bond` of #1410 (`feat/add-brick-bonds`, cycle 3 of its plan) on the base branch.

**Test files:** new `bridge/react/masonry-openings-harness-fixtures.test.ts`, `app/harness-paint.test.ts`, and the sweeps below.

**Implementer may touch:** new `bridge/react/masonry-openings-harness-fixtures.ts`, `bridge/react/harness-fixtures.ts`, `bridge/react/scene-harness-camera-pose.ts`, `app/harness-paint.ts`, `app/harness-environment.ts` (the key and its line in the comment), and the type that lists the scene names (`HarnessScene`).

**Public surface:** the scene name `masonry-openings` and the paint name `masonry-openings`, as `&scene=masonry-openings&paint=masonry-openings`. The module exports `masonryOpeningsProject(): Project`, in the form of `storyJointProject` of `bridge/react/story-joint-harness-fixtures.ts`.

**RED cases:**

- `masonryOpeningsProject()` is an invented house of two stories, floors `ground` and `upper`, each a closed loop of four walls 6000 by 4000 mm. The front wall of `ground` has a `single-swing-door` and one `double-hung-window`; the front wall of `upper` has two `double-hung-window`s 60 mm apart and one `arched-window`. Nothing is stored on any sill or lintel.
- `resolveHarnessPaint('masonry-openings')` gives `treatmentForPattern` of `brick-running-bond` under the story key of `ground` and of `clapboard` under the story key of `upper`, and nothing else.
- With that paint, `openingStoneStatesOfGraph` of the scene gives the ground window a sill and a lintel, the door a lintel only, and every upper opening no stone.
- The scene is registered: the harness fixtures have the key, and it has a camera pose that looks at the front of the house.

**Sweeps in the same RED step:** the tests that list every scene name or every paint name (`bridge/react/scene-harness-view.test.ts`, `app/harness-paint.test.ts`, and any list in `app/harness-environment*.test.ts`) get the new name.

**GREEN:** one fixture module with named sizes, one entry in `NAMED_PAINT_STORES` with its name in the comment of `resolveHarnessPaint`, one camera pose, one scene key. `app/harness-environment.ts` has room now (fact 16): add `masonry-openings` to `HARNESS_GEOMETRY_SCENE_KEYS` and a sentence to its comment. `TWO_STORY_SCENE_KEYS` (`app/harness-environment-two-story.ts`) is the list of two other houses and stays as it is. The paint `story-cladding` is the model for a cladding on each of two stories. Derive the graph with `deriveSceneGraph(project, BUILTIN_ELEMENT_KINDS)` so that it has its plan geometry (fact 7).

**Commits:** `test: add a house in brick below and clapboard above to the scene harness` / `feat: add a house in brick below and clapboard above to the scene harness`

---

## After the cycles

The coordinator does these; they are not cycles.

1. **Scene pictures.** Two new tests in `e2e/tests/scene-visual-regression.spec.ts` with `captureShell(page, '&scene=masonry-openings&paint=masonry-openings', snapshotOfPieces('masonry-openings.webgl.png'))`, and a second pose close to the ground window that shows the projection of the sill and the lintel. The darwin files come from a local run, the linux files from `refresh-scene-baselines.yml`, in one `test(e2e):` commit. The pictures show the two "done when" points of the issue: a window in brick with both stones, and windows in siding with neither.
2. **No other picture moves.** No existing scene has a masonry cladding, so every existing scene baseline and every plan baseline must stay as it is. A moved picture is a defect of this work.
3. **Story baseline.** The story of the new component (`opening-sill-and-lintel-fields.stories.tsx`, written in the RED commit of cycle 8) gets its baseline on CI, before the PR opens. The `Default` story of the opening inspector shows a door in a wall that stands alone. If that wall has an outdoor face on the base branch, the story gains the two lists, and its baseline is refreshed in the same step.
4. **Journey.** One browser journey in `e2e/tests`: open a plan with a window in an outer wall, give the story a brick cladding, select the window, see "Follow the cladding (stone)" in the "Sill" list, choose "None", save, reload, and see "None" again. If the cladding control of #1408 is not in the group branch yet, the journey starts from a plan file that has the story entry.
5. **Format specification.** One sentence in section 4.1 of `docs/specs/2026-06-10-vernacular-floor-plan-format.md` for `sill` and `lintel`, with the final revision number, as a `docs:` commit under ADR-0310.
6. **Checks.** The full chain, `pnpm green:proof` over the range, and `pnpm rgb:audit`, before the PR. Open a plan saved before this work and compare it in 3D and on the plan.
7. **Sizes.** Show the owner the pictures and ask once whether the registry sizes look right (decision 3 of ADR-0310). A change is one edit of the registry and the tests of cycle 1.
8. **Cost.** The engine now computes `outdoorFaces` for the openings and for the walls of a story. Measure only when the owner schedules it; a shared result is the fix if it shows.

## Defaults taken

Each was taken without a ruling, for the best end state of someone who models an old house. ADR-0310 has the reasons.

1. The sill and the lintel each have their own setting, where the issue and ADR-0296 had one for both.
2. The sizes are optional on the opening and come from the registry when absent, so a plan follows a later correction of the registry.
3. Registry sizes: sill 135 by 40 mm with 50 mm past each jamb; lintel 203 by 20 mm with 100 mm past each jamb. Starting values, not from a cited source.
4. A door gets a lintel by default and no sill. A stored stone sill on a door is drawn as a threshold stone.
5. An opening with a curved head gets no lintel, stored or default, until arches exist.
6. Stones go on one outdoor face. A wall that stands free gets them on the side away from the room side or the facing side. An opening with no outdoor face draws none and keeps what is stored.
7. A stone ends at the end of the outdoor face, and halfway to a neighbor opening that is level with it. It is left out under a transom or over an opening below, and a lintel is cut at the wall top and left out when less than half remains.
8. Facet windows of a bay follow the cladding and have no setting.
9. The stones have one fixed color (role `stoneTrim`, `0xd9d2c0`) and are not paintable. They are in the object of the opening, beside the group that a door or sash motion moves, so they stay in place when a door opens.
10. One command sets either part; `null` goes back to "follow the cladding".
11. The inspector uses a list with three entries for each part, and the size labels "Sill thickness" and "Lintel height", because "Sill height" is taken. A size field stores on Enter or when it loses focus, and emptying a size that is not stored stores nothing.
12. The plan draws the sill outline and no lintel. The exported plan draws neither.
13. The lists show for every opening on an outdoor face, also in a sided wall.
14. The harness scene is a new invented house, so that no existing picture moves.

There is no open question that stops the build. The owner is asked once, after the pictures exist, whether the sizes look right.

## Left out

- Brick jack arches, segmental arches, and any arch over a curved head. The issue asks for stone only.
- Brick rowlock sills and wood sills.
- A sloped top of the sill, a drip, and the stone carried into the reveal to the window frame. The last needs a change of the wall builder.
- A color or a finish for the stones.
- A setting for all openings of a story or a wall at once, and a setting on the facet windows of a bay.
- Stones on both faces of a wall that stands free.
- The sill in the exported plan, which draws no finish today.
- Quoins, belt courses, and water tables.
- A cut of the wall face behind a stone. The stone covers it.
