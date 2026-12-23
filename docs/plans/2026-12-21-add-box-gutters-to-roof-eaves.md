# Plan: box gutters on roof eaves (#1650)

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. The test author never reads
> implementation source and the implementer never reads test source. This plan is the first of
> three stages and is one pull request.
> **Revised on 22 December 2026 after the owner's review.** The first version of this plan gave a
> roof one gutter setting for all its eaves and described the gutter wrongly.
> **Revised again the same day.** The owner's choice "Finish choice now" was for a "Gutter lining"
> target in the roof's Finish section with its own saved finish, so that target is part of this
> stage (decision 13; cycles 12, 13, 16, 26, and 27). Cycles 1 to 10 did not change.
> **Revised a third time the same day.** The first joined cut left a hole where two guttered
> eaves meet at an inside corner. Decision 6 and cycle 10 changed: a floor is cut where its face
> is cut, the valley divides the corner, and a trough that is cut on a valley gets an end unless
> the trough of the other roof matches it. The test of cycle 10 needs the changes
> listed in that cycle. Cycles 1 to 9 did not change. Three questions for the owner are at the
> end; the recommended answer of each is the working default, and no cycle waits for an answer.
> **Revised a fourth time the same day**, after the review of cycles 1 to 11. The joined cut of
> the third revision left ends across a continuous gutter, and holes at stops that are not on a
> valley. Decision 6 now has one rule: every side and end is read from the edges of the cut
> floor, and an end is left off where a like trough continues past the edge. The limit "no end
> on the fascia line or a gable wall of another body" is gone. Cycle 10a is new and carries the
> change. Every other cycle keeps its number and its tests.

Branch `feat/add-box-gutters-to-roof-eaves`, on `main` at 384eb2580, worktree
`/Users/dan/workspace/vernacular.wt/box-gutters`. Decision record: ADR-0291 (revised
with this plan). It amends
`docs/specs/2026-12-04-roofs-and-porches.md` (the roofs spec) sections 1.3, 4.1, 6.1, 6.3, 6.6,
9.1, 10, 11, 12.2, 13, and 16, and the Roof entry of
`docs/specs/2026-06-10-vernacular-floor-plan-format.md` (the format spec). Prior rulings: ADR-0245
(roofs are authored convex bodies), ADR-0284 (the roof profile), ADR-0178 (schema revisions),
ADR-0282 (undo steps). Issue #1650, milestone 0.5.0.

## What a box gutter is

A box gutter (also called an internal, parallel, trough, or built-in gutter) is part of the roof
carpentry: a trough with a rectangular or four-sided cross-section, set into the top of the roof
along its edge. Designs vary. The wood needs a liner to keep it from rot: sheet metal (copper,
terne or tin plate, lead), EPDM rubber, roofing felt, or asphalt. The trough is open to the sky
and is rarely, if ever, visible from the ground: from below, an eave with a box gutter looks like
an eave without one.

The trough is laid to a slight fall toward an outlet: a downspout, or an outlet through a parapet
into the head of a downspout. One continuous gutter can have several stretches that fall in
different directions to different outlets, and the gutter of one edge can drain into the gutter
of the next edge around a corner. A roof can have a box gutter on some edges and not on others,
and a house can mix gutter kinds (box gutters on one roof, hung half-round gutters on another).

Every description in this plan, in ADR-0291, and in the UI text below follows this section. The
words "bottom edge" or "foot" of the roof, and any claim that the gutter changes the look of the
cornice from the street, are wrong and must not come back.

### Sources

Read on 22 December 2026:

- Wikipedia, "Box gutter": the four names; "usually rectangular in shape"; lined with "EPDM
  rubber, metal, asphalt, or roofing felt"; concealed "behind a parapet or the eaves, or in a
  roof valley"; "a maximum slope of 1:200 and a minimum of 1:400". The slope sentence has no
  citation in the article.
- National Park Service, Preservation Brief 4, "Roofing for Historic Buildings" (Sarah M.
  Sweetser): built-in gutters "set within the perimeter of the roof"; downspouts inside the walls,
  or drainage "through a parapet to exterior downspouts". On sheet metals in general, not gutter
  liners in particular: lead and copper came first, tin plate became the most common roofing
  metal once rolling mills were established and was kept painted, and terne plate is often
  confused with tin plate.
- InspectAPedia, "Integral gutters": built "into the roof structure itself as a trough";
  "virtually hidden from view from ground level"; lined historically with "terne metal, lead
  plated tin, or copper"; relined today with copper, other metal, EPDM, or modified bitumen; a
  tapered bottom board "created the slope necessary for the gutter to drain properly" (no figure).
- True Tales from Old Houses, "Built-in box gutter FAQs": terne lined many American built-in
  gutters; copper, stainless steel, and zinc for restoration; EPDM relining.
- Peter Watson, "Built-In Gutters", restoration daybook of the Dr. Oliver Bronson House, 26 July
  2011: the gutter concealed "behind the cornice or made integral with it"; the earliest cut from
  one piece of wood; later linings of paint, tar, lead, terne, or copper.
- New Zealand Metal Roofing Manufacturers, Code of Practice, section 5.6: a parapet outlet
  "should discharge into a rainwater head".
- roof.wiki, "Box gutter" (a secondary page; the standards it cites were not read): modern rules
  that ask for steeper falls (1:200 down to 1:40 in one Australian state, at least 1:100 in New
  Zealand) and at least two outlets on each run.

Carried over from the first version of this plan and not read again: F. E. Kidder, _Building
Construction and Superintendence, Part II_ (sizes 4x6, 5x7, 5x8 in; a fall of at least 1 inch in
20 feet, which is 1:240); Peter Watson, "Peeling Back The Roof", 6 August 2011 (a gutter of about
1812 with a 3 inch channel); Dennis Sansiveri, _Fine Homebuilding_ 90 (1994). The period sizes of
cycle 3 rest on these three.

Not verified: which liner each period used. The liner defaults of cycle 3 are starting values
from the general statements above. The 1:200 to 1:400 range has one uncited source, agrees with
Kidder's 1:240, and is shallower than the modern rules on the secondary page, so the fall of
stage 3 must be an editable value and not a hard limit.

## Goal of this stage

Each eave edge of a roof can carry a box gutter with a width, a depth, and a liner. The trough is
cut into the top of the roof behind the fascia: it runs from the eave line in to a back line, the
lower roof face of that eave stops at the back line, two troughs of the same size meet at a hip
in an open miter, and a trough that stops (at a rake, at a wall, or at a hip whose other eave has
no such trough) is closed by an end face. Gable and abutting edges never take a gutter. The
inspector adds box gutters to all eaves in one step and edits them together, and its "By side"
part adds, removes, and edits them one at a time. Sizes and liner start from a period registry.
The plan draws each trough's back edge, the 3D view builds the lined trough in the liner's color,
and the gutters survive save and reload. The roof's Finish section gets a "Gutter lining" target:
a finish saved there replaces the liner's look on every trough of that roof, and without one each
trough shows its liner's color. A plan saved before the change opens unchanged, and a roof without
a gutter derives exactly what it derives today.

## Stages

Every later field is optional and additive, so a file saved by stage 1 needs no migration.

| Capability                                                                           | Stage | Why there                                                                                                |
| ------------------------------------------------------------------------------------ | ----- | -------------------------------------------------------------------------------------------------------- |
| A box gutter on each eave edge of a roof body, on all eaves or some                  | 1     | The stored shape must be right from the first file                                                       |
| Trough geometry: miters, ends at rakes, walls, and hips; narrowing; mansard; joined  | 1     | Without ends on hips a gutter on some eaves is wrong                                                     |
| Liner material chosen from a list; it gives the trough its default look in 3D        | 1     | The file records what the gutter is lined with                                                           |
| A "Gutter lining" target in the roof's Finish section, with its own saved finish     | 1     | Owner ruling: "Finish choice now"                                                                        |
| Width and depth fields; period defaults                                              | 1     | Owner ruling                                                                                             |
| "Box gutters on all eaves" and the "By side" list in the roof inspector              | 1     | Owner's suggestion of a simple and a detailed way                                                        |
| Back edge of the trough in the plan; trough filled on the floor above                | 1     | Issue acceptance                                                                                         |
| A level trough floor                                                                 | 1     | The fall is 2.5 to 5 mm per meter inside a hidden trough; see "The fall"                                 |
| Box gutters on porch roofs (mansard porches included)                                | 2     | Reuses the stage 1 geometry; needs the porch model, rules, cover builder, and inspector (question 1)     |
| Outlets, runs, the fall, plan arrows and outlet symbols, the low-end notice          | 3     | Needs outlets as stored objects and runs across corners; nothing in stage 1 changes meaning (question 3) |
| A finish for the lining of one trough alone; patterns and image textures on a lining | Later | Stage 1 has one lining finish per roof, a plain color; a key with an edge id is additive                 |
| Hung gutters (half-round, ogee), downspouts as 3D objects                            | Later | New `kind` values of `RoofGutter` and new parts                                                          |
| A stepped junction where gutters of two sizes meet; a gutter on part of an edge      | Later | Rare; stage 1 closes each trough on the hip                                                              |
| Box gutters behind a parapet, in a valley, or at the break of a mansard              | Later | Not at an eave; each needs its own host (a parapet element does not exist yet)                           |

### The fall

The owner's range, 1:200 to 1:400, is 5 to 2.5 mm per meter: 25 to 50 mm over a 10 m eave. The
front edge of the trough and the fascia stay level; the fall is made inside the trough by the
bottom board. So the fall never shows on an elevation or from the ground. In the 3D view it shows
only to a camera that looks down into the trough, as a floor that is 25 to 50 mm lower at one end
of a 10 m run. It matters in the plan, where drawings show it with fall arrows and outlet
symbols. Stage 1 therefore draws a level floor and no arrows.

`depth` is stored as the depth at the trough's highest point, where it is shallowest. Stage 3
slopes the floor down from there toward each outlet, so the depth at an outlet is `depth` plus
the run times the fall. A gutter with no stored outlet stays level, so a stage 1 file derives the
same geometry in stage 3. The depth rule (below the 200 mm eave thickness) guards the high point
only. At the low end a long run can reach the soffit: 125 mm deep with 10 m at 1:200 gives
175 mm, and with 20 m gives 225 mm. Stage 3 handles that in the derivation, which stops the
floor a fixed clearance above the soffit, and with an inspector notice that asks for another
outlet. It is not a rule, because a rule would refuse outline edits that lengthen an eave.

## What the code does today

Each point was read on this branch at 9965dddfa.

1. **Model.** `Roof` (`core/model/roof.ts`) has `id`, `name?`, `outline`, `pitch`, `overhang`,
   `rakeOverhang`, `plateHeight?`, `profile?`, `extensions?`. `RoofEdge` has `id`, `start`, and
   `kind: 'eave' | 'gable' | 'abutting'`. `createRoof` (`core/roof/create-roof.ts`) takes
   `NewRoofEdge { start, kind?, id? }` and copies optional fields only when given.
   `CURRENT_SCHEMA_VERSION = 19`, `CURRENT_SCHEMA_REVISION = 4` (`core/model/factories.ts`;
   revision 4 is the porch roof profile); the doc comment above the revision lists every revision.
2. **Edges survive edits.** `reversedLoop` (`core/geometry/convex-loop-rules.ts`) and
   `core/roof/roof-edge-moved-out.ts` spread each edge, so a new edge field survives rewinding and
   outline edits. `withEdgeKinds` in `core/commands/handlers/roof-command-handlers.ts` does
   `{ ...edge, kind }` for both the edge kind command and the form command, so a field on an edge
   also survives a change to `gable` unless that helper drops it.
3. **Eaves.** `roofEaves(body, faces)` (`core/roof/roof-eaves.ts`, about 190 lines) returns
   `RoofEaves { soffits, fascias, eaveEnds }`. For each eave edge it finds the lower face
   (`edgeId` match, no `tier`), clips it beyond the plate line for the soffit, and gives a fascia
   on each face edge that lies on the eave's outset line. An eave whose face never reaches its
   outset line gets a soffit and no fascia. A fascia faces the right-hand side of `from` to `to`,
   out of the outline. `eaveLineHeight(body) = plateHeight - pitch * overhang`; `soffitHeight =
eaveLineHeight - roofThickness()`, and `roofThickness()` is 200
   (`core/roof/roof-thickness.ts`).
4. **Geometry.** `deriveRoofGeometry` (`core/roof/roof-geometry.ts`) returns `RoofGeometry {
roofId, plateHeight, footprint, faces, lines, gableEndWalls, soffits, fascias, eaveEnds }`, and
   `emptyRoofGeometry` for a roof the rules reject. The joined form is `deriveJoinedRoofGeometry`
   (`core/roof/joined-roof-geometry.ts`), whose eave trim comes from `joinedRoofEaves`
   (`core/roof/joined-roof-eaves.ts`, 220 lines): soffits cut with `subtractConvexPolygons`,
   fascias cut by spans, and an eave end dropped when its middle lies inside another body.
5. **Lines.** `RoofLineKind = 'eave' | 'rake' | 'abutment' | 'ridge' | 'hip' | 'valley' | 'break'`
   (`core/roof/roof-lines.ts`). Exhaustive records over it: `STYLE_OF_LINE_KIND` in
   `core/scene/roof-plan-primitives.ts` and a `satisfies Record<RoofLineKind, true>` in
   `core/roof/joined-roof-lines-test-support.ts`. The host floor draws boundary kinds in
   `BOUNDARY_STYLE` and creases in `CREASE_STYLE`; the floor above fills each plane piece and
   draws every line solid (`lowerRoofPrimitives`).
6. **Scene node and memo.** `roofSceneNode` (`core/scene/roof-scene-node.ts`) snaps the trim to
   the derived grid and carries `trimSurface: { kind: 'roof-trim', roofId }`. `mergedPorchRoof`
   (`core/scene/merged-porch-roof.ts`) also builds roof scene nodes. The memo compares roofs with
   `ROOF_COMPARISONS` and edges with `ROOF_EDGE_COMPARISONS` (`id`, `kind`, `start`) in
   `core/scene/overlapping-roof-bodies.ts`; each `satisfies Record<keyof ..., Comparison<...>>`,
   so a new `RoofEdge` key fails the typecheck until it is listed.
7. **Engine.** `buildRoofTrim` (`engine/scene/roof-trim-builder.ts`) makes one mesh per soffit,
   fascia, and eave end with the `trim` role and `node.trimSurface`. `SurfaceRole` is in
   `engine/materials/material-provider.ts`; `ROLE_MATERIAL_PARAMETERS` in
   `engine/materials/role-appearance.ts` gives each role a color; pinned by
   `engine/materials/role-appearance-roof.test.ts`. The roof builder is wired in
   `engine/scene-view/roof-element-builder.ts`.
8. **Commands.** `core/commands/handlers/roof-commands.ts` has `ADD_ROOFS`, `REMOVE_ROOF`,
   `SET_ROOF_OUTLINE`, `SET_ROOF_EDGE_KIND` (`kinds: Record<string, RoofEdgeKind>`, rules
   `roof/no-such-edge` and `roof/edge-kinds-empty`), `SET_ROOF_PARAMETERS`, and `SET_ROOF_FORM`,
   each builder typed `CommandOf<RoofCommands, typeof X>`. `ROOF_SAMPLES:
CommandSamples<roofs.RoofCommands>` in `core/commands/testing/floor-command-samples.ts` must
   list every roof command. Rule names are `RoofRuleName` in `core/model/rejection.ts`, with one
   sample each in `core/commands/testing/roof-rule-samples.ts`.
9. **Presets.** `core/registries/roof-presets.ts` is a per-period registry built with
   `createRegistry`, with an `unknown` fallback. The period of a floor is
   `resolvePeriod(project, floorId)`.
10. **Inspector.** `RoofInspector` (`editor/elements/roof/roof-inspector.tsx`, 118 lines) stacks
    the shape controls, `RoofWallSides` (one checkbox per side, named by
    `roofEdgeFacing` and `namesBySide`: "North side"), `RoofParameterFields`, gable notices, and
    `RoofFinishSection`. The profile fields show a refused value as invalid with the rule sentence
    (`roof-profile-rule-sentence.test.tsx`).
11. **Harness.** Geometry scenes are listed in `HARNESS_GEOMETRY_SCENE_KEYS`
    (`app/harness-environment.ts`) and built in `bridge/react/*-harness-fixtures.ts`.
    `bridge/react/two-plane-roof-harness-fixtures.ts` is the nearest model. Scene baselines are in
    `e2e/tests/scene-visual-regression.spec.ts` (`captureShell`).
12. **Finishes.** A finish is a `SurfaceTreatment` in `Project.paint` under `surfaceKey(ref)`
    (`core/model/paint.ts`). The roof kinds of `SurfaceRef` are `roof-plane`, `roof-deck`,
    `gable-wall`, and `roof-trim`; `roofSurfaceKeyParts` gives `roof-deck:<roofId>` and
    `roof-trim:<roofId>`. The schema does not list paint keys. `isRoofPaintKey`
    (`core/paint/roof-paint-keys.ts`) reads its kinds from an object that `satisfies
Record<RoofSurfaceRef['kind'], true>`, so a new roof kind fails the typecheck until it is
    listed, and so does `REF_OF_EACH_ROOF_KIND` in `core/model/roof-deck-key.test.ts`. The
    remove-roof handler and `roofEdit.remove` drop every key that `isRoofPaintKey` owns, and undo
    restores them. No other roof command touches `paint` ("an edit never changes `state.paint`",
    `roof-command-handlers.ts`): the key of a plane whose edge left the outline, or of a deck
    whose profile was removed, stays in the file and is not drawn. - **Material.** `SurfaceMaterialProvider.material(role, ref)`
    (`engine/materials/surface-material-provider.ts`) draws the image of the key, else the
    treatment of the key, else the neutral material of the role. A painted material is cached
    by key alone and takes only its name from the role. A paint change swaps the `paint`
    reference, so the floor is rebuilt with a new provider
    (`engine/scene-view/floor-build.ts`). - **Pick.** `singleSurfaceMesh` puts its `ref` in `userData.surface`. A click
    (`commitSelectionAt`, `bridge/react/scene-selection.tsx`) makes that surface the active
    one when its roof is already selected, and `wholeSurfaceOf(surface)` otherwise
    (`core/paint/whole-surface.ts`: a plane or the deck gives the whole roof). When the
    selection changes, `paintTargetForSelection` (`editor/paint/entity-surface.ts`) keeps an
    active plane or deck of the newly selected roof and otherwise targets the whole roof. - **Finish section.** `RoofFinishSection` (`editor/elements/roof/roof-finish-section.tsx`)
    lists "Whole roof", each plane, and "Deck" under "Applies to", shows the option whose key
    equals the active surface (else "Whole roof"), and offers a `ColorPicker`, a
    `PatternPicker` (roofing, for `roof-plane` and `roof-deck` only, from `patternFamilyFor`),
    and "Same as the roof" on a plane or deck with its own finish, which dispatches
    `clearSurfacePaint`. It has no option for `roof-trim` or `gable-wall`: a click on trim
    leaves "Whole roof" chosen. The deck is the nearest model for a new target
    (`roof-finish-section-deck.test.tsx`). - **Plan.** The plan and the SVG export draw roof lines and no roof finish
    (`core/scene/roof-plan-primitives.ts` reads no paint).

## Global constraints

- Each numbered cycle except the baseline steps: one `test:` commit with the failing test, one
  `feat:` commit that touches no test file, then one `refactor:` commit, or an empty
  `refactor: mark the <cycle> cycle blue` marker when the review finds nothing. `docs:` and
  `test(e2e):` commits stand outside the cycles.
- **Bit-identical rule.** For a roof with no gutter on any edge, every derived number, face, line,
  scene node, and baseline stays exactly as it is. A GREEN that moves an existing expectation
  (other than the named retrofits of a required new field) has broken the design: stop and report.
- ESLint: functions at most 40 lines, files at most 300 lines, at most 3 parameters, no magic
  numbers outside `core/registries/` and tests. `roof-eaves.ts` and `joined-roof-eaves.ts` are
  near the file limit, so the gutter derivation goes in new files.
- `core/` imports no React or Three.js; `engine/` is the only Three.js importer; every mutation
  goes through `dispatch(command)`.
- Lane brief: Node 22 first on `PATH` (`/Users/dan/.nvm/versions/node/v22.22.3/bin`), commit with
  `--no-verify` after running eslint, prettier, the typecheck, and commitlint by hand, and never
  use any `git stash` command.
- Test buildings are invented. Pitch is rise over run. Heights are millimeters above the host
  floor's finished floor. US English, no em-dashes, no other product names.
- Nothing under `core/porch/` changes in this stage.

## History: the seven tests written before the design changed

The branch held seven `test:` commits written for the first version of the plan. It was not
pushed at that time, so the test author rewrote each commit that needed a change before its GREEN
ran. The branch was later rebuilt, and none of those commits is in its history. This section
records what became of each test. Below, "on the branch" means that a test already existed when
this plan was written.

| Pins                                 | Fate                                                                                                                                                                                                                                                                                                     |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Document validates and round-trips   | **Amend.** The gutter moves from `Roof.gutter` to an edge of `outline` and gains `liner`. Build the roof with `NewRoofEdge.gutter`. Add the damaged cases "no liner", "a liner that is not in the list", and "a `gutter` key on the roof itself". Keep the helpers, the revision pin, and the old cases. |
| Width and depth rules                | **Amend.** The sample roofs carry the gutter on an eave edge. Add the rule `roof/gutter-on-eave` and its sample to `roof-rule-samples.ts`. The two sentences and `MAXIMUM_GUTTER_WIDTH_MM` stay.                                                                                                         |
| Period width and depth               | **Amend.** Each row gains its `liner`; the sample roof carries the preset on its eave edges. Sizes stay.                                                                                                                                                                                                 |
| Mitered troughs of a hip             | **Keep the test.** Amend only `roof-gutter-samples-test-support.ts`: the builders put the same gutter (with `liner: 'terne'`) on every eave edge and on no other edge, and `withoutGutter` strips the gutter from every edge. Every expected number holds.                                               |
| Ends at rakes and abutting edges     | **Keep.** Unchanged; it reads the amended builders.                                                                                                                                                                                                                                                      |
| Overhang narrows or removes a trough | **Keep the test.** Its addition to the support file (`gutteredShortEaveRoof`) takes the same builder change.                                                                                                                                                                                             |
| Faces stop at the back line          | **Keep.** Unchanged.                                                                                                                                                                                                                                                                                     |

None is dropped. The kept tests stay valid because a roof with the same gutter on all its eaves
derives the same troughs in both designs; the new behavior (gutters on some eaves, or of two
sizes) is pinned by the new cycle 8 in its own file.

## Decisions this plan makes

1. **One ADR, ADR-0291.** No second ADR. If an owner ruling differs from a recommendation, the
   ADR is revised in a `docs:` commit before the cycle it changes.
2. **Stored shape** (`core/model/roof.ts`):

   ```ts
   /** What lines the trough of a box gutter. The ids of `core/registries/gutter-liners.ts`. */
   export type GutterLiner = 'copper' | 'terne' | 'lead' | 'epdm' | 'roofing-felt' | 'asphalt'

   /** A lined trough set into the top of the roof along an eave. See ADR-0291. */
   export interface BoxGutter {
     kind: 'box'
     /** Across the top of the trough, from the eave line in to its back line, in millimeters. */
     width: number
     /** From the front edge down to the floor at the trough's highest point, in millimeters. */
     depth: number
     liner: GutterLiner
   }

   /** The gutter of one eave edge. Other kinds (a hung gutter) join this union later. */
   export type RoofGutter = BoxGutter
   ```

   `RoofEdge.gutter?: RoofGutter` and `NewRoofEdge.gutter?: RoofGutter`. Absent means no gutter.
   JSDoc `@exclusiveMinimum 0` on `width` and `depth` so the schema generator emits the bounds.
   `Roof` itself gains no field. The gutter is on the edge, not in a list on the roof, so it can
   never name an edge that is gone, and every code path that spreads an edge carries it.

3. **Derived shape** (new `core/roof/roof-gutters.ts`), as in the first version except
   for `atRake` on an end:

   ```ts
   /** The level floor of a trough, counterclockwise seen from above; it faces up. */
   export interface RoofGutterFloor {
     roofId: string
     edgeId: string
     height: number
     corners: Point[]
   }
   /**
    * An upright lining of a trough with a level top. It faces the right-hand side of `from` to
    * `to`, into the trough: `front` lies on the eave line behind the fascia, `back` on the back line.
    */
   export interface RoofGutterSide {
     roofId: string
     edgeId: string
     kind: 'front' | 'back'
     from: Point
     to: Point
     bottom: number
     top: number
   }
   /** The face that closes a trough where it stops; it faces into the trough. */
   export interface RoofGutterEnd {
     roofId: string
     edgeId: string
     /** Whether the trough stops at a gable rake, so the end lies in the plane of the eave end there. */
     atRake: boolean
     corners: RoofEaveEndCorners
   }
   export interface RoofGutterParts {
     floors: RoofGutterFloor[]
     sides: RoofGutterSide[]
     ends: RoofGutterEnd[]
   }
   /** Frozen empty lists, exported for fixtures. */
   export declare const NO_GUTTER_PARTS: RoofGutterParts
   ```

   `RoofEaves`, `RoofGeometry`, and `RoofSceneNode` each gain a required `gutters:
RoofGutterParts`. The liner and the finish are not part of the geometry: the scene node carries
   them apart (decisions 8 and 13).

4. **The trough of one eave.** An eave edge has a trough when it stores a box gutter and the
   single-body derivation gives it a fascia. Its trough width is `min(gutter.width,
roof.overhang)`. Its region is the eave's lower face (no `tier`, no `deck`) cut down to the
   strip within the trough width of the eave line. The floor is that region, level at
   `eaveLineHeight(body) - depth`. The `front` side stands on the region's edge on the eave line,
   from the floor up to the eave line height. The `back` side stands on the region's edge on the
   back line, from the floor up to the roof surface there, `eaveLineHeight + pitch * troughWidth`.
   Every other edge of the region lies on a rake line, an abutment line, or a hip, and gets an
   end face from the floor up to the roof surface along it, with one exception: on a hip whose
   other eave has a trough of the same trough width and the same depth, the two troughs are one
   gutter and the hip stays open (a miter). The liner plays no part in that test. Two widths
   or two depths are the same when they differ by at most `LENGTH_TOLERANCE_MM` (cycle 10a).
   This is the rule of decision 6 on one body: an end is left off where a like trough continues
   past the edge.
5. **Faces stop at the back line.** The single-body and joined geometries clip the lower face of
   each eave that has a trough to the inner side of its back line. The face of an eave without a
   trough is not touched, also when the next eave has one. Lines are derived from the unclipped
   faces, as today, so the eave, hip, and rake lines do not move; `gutter` lines are added along
   the back sides. `roofEaves` keeps reading the unclipped faces, so soffits, fascias, and eave
   ends never change.
6. **Joined cut: every part follows the cut floor.** A new `core/roof/joined-roof-gutters.ts`
   derives the gutter parts of one body among the others. The lining of a trough stands in for
   the strip of roof face that the trough replaces, so it shows where that strip of face would
   show. The floor is cut, and every side and end is then read from the edges of the cut floor:
   - **Floors** are cut by `subtractConvexPolygons` against the regions hidden from the plane of
     the lower face that the trough is set into. These are the regions that `visibleRoofFaces`
     removes from that face (`regionsHiddenFrom(placed, eaveHeightPlane(placed, plane), other)`
     for every other body). A floor is not cut at its own height. At an inside corner the floor
     of each body lies inside the eave band of the other, above its soffit and below its roof
     surface, so a cut at the floor height removes both floors from the square where the two
     eaves overlap. With the clipped faces that leaves a hole one trough wide.
   - **Outer edges.** The outer edges of a trough's cut floor are the edges of its pieces,
     less the seams between two of its pieces, with edges that continue each other on one line
     joined into one. Each has the floor on its right. Sides and ends come from these edges and
     from nothing else: not from the parts of the single body, not from the cut fascias, and not
     from a list of valleys.
   - **Sides.** An outer edge on the trough's eave line carries a `front` side, from the floor
     up to the eave line height. An outer edge on its back line carries a `back` side, from the
     floor up to the roof surface there. An edge is on a line when both its ends are, within
     `LENGTH_TOLERANCE_MM`, as in decision 4.
   - **Ends.** Every other outer edge is a place where the floor stops: a rake, an abutment, a
     hip, a valley, the wall or the boxed eave of another body, or the border of a shared
     surface. It carries an end from the floor up to the trough's own roof plane along the edge,
     facing into the trough, with the corners of a hip end of decision 4, except on the spans
     where the gutter continues.
   - **Continues.** Take a point of an outer edge E of a trough T, and the sample point that
     lies `ROOF_LINE_SAMPLE_MM` (0.01 mm) from it, square to E, on the side away from T's floor.
     The gutter continues at that point of E when the sample point lies on a cut floor piece of
     another trough T' that is like T. "On a piece" is inside it or on its border within
     `LENGTH_TOLERANCE_MM`, as `spanInside` counts it. T' is like T when their floor heights in
     the world (the elevation of the story plus the trough's floor height) differ by at most
     `LENGTH_TOLERANCE_MM`, and their trough widths (decision 4) differ by at most
     `LENGTH_TOLERANCE_MM`. T' is any other trough of the joined set, of the same body or of
     another. The liner plays no part. The end stands on each span of E where the gutter does
     not continue. A span shorter than `GUTTER_END_MIN_LENGTH_MM` (1 mm, a new constant of this
     file) carries no end.

   The test runs span by span along the edge and never compares corners or whole edges. Two
   floors that meet along only a part of an edge (a wall a few millimeters out of line, three
   bodies on one line, a trough that passes a corner of another) continue each other on that
   part. A match of four corners leaves an end there. The rule reads no height of another
   body's roof surface, so it needs no valley test and no `HOLDS_EDGE_LIMIT_MM`: where two
   bodies share a surface, both floors are cut on the border of the same hidden region, so the
   floor of the second lies just past the cut edge of the first, and the sample point finds it.
   The floors are level, so `LENGTH_TOLERANCE_MM` is enough for their heights. The minimum end
   length is there for two reasons. The sample point is 0.01 mm out, so where the next floor
   meets E at an angle, a length of 0.01 mm times the cotangent of that angle at an end of E
   reads as not continued (0.01 mm at a mitered corner), and the corners of two cuts on one
   border can differ by a few thousandths of a millimeter. An end on such a sliver would be a
   quad with no area. A step of under 1 mm between two troughs also stays open, and does not
   show.

   What the rule gives:
   - **Inside corner.** The valley divides the square where the two eaves overlap. Each body
     keeps the part on its own side, where its own roof plane is the upper one, and the faces,
     floors, and back sides of both bodies stop on that one line. Like troughs run on around the
     corner: every point of the square lies under exactly one floor (two triangles, one of each
     body, that meet on the valley), no side or end crosses the run, and there is no hole. For
     two eaves with the same eave line height and pitch, like troughs have the same trough width
     and the same depth, as in decision 4. Two troughs that differ each stop with an end on the
     valley, back to back over the length they share, as the two ends on one hip in cycle 8. A
     trough on one body only stops with an end on the valley, and the whole face of the other
     body starts at the top edge of that end.
   - **One eave line.** A trough can stop at a hip of its own body where the roof joined there
     carries a trough on along the same eave line. With like troughs the hip carries no end, and
     the fronts and the backs of the two meet in line. With no trough on the other roof, the
     trough gets an end on its hip. With two sizes, each trough gets its own end on that line,
     back to back.
   - **Butt joint.** Two roofs can meet on one line: two flush gable walls, two abutting edges,
     or an abutting edge under the rake overhang of the other roof. Like troughs run through the
     joint with no end. A trough beside a roof with none, or with one of another size, is closed
     at the joint.
   - **Out of line.** Like troughs of two roofs whose walls are a little out of line (1 to 40 mm
     over a 10 m wall in cycle 10a) run on with no end where the shared surface changes hands.
     Where two like troughs meet with a step of 1 mm or more across the run, each gets a short
     end over the part of its edge that the other floor does not cover, so the run stays closed.
   - **A wall or an eave of another body.** A trough that runs into a gable wall of another
     body, or under its boxed eave, stops where its floor is cut and gets an end there. The third
     revision of this plan gave such an edge no end. The one rule closes it, because nothing
     continues behind the edge.
   - **One body.** A body with no neighbor gets the parts of decision 4. The like trough past an
     open miter is the next trough of the same body.

   **Stored order.** No body owns a corner or a joint, and this file never reads
   `placed.order`. The order of the roofs shows in one place only, through the floor cut. Where
   two bodies have one roof plane in common, section 6.2 of the roofs spec gives that shared
   surface to the body stored first. So the face of the first body shows there, and its trough
   with it. With like troughs on both bodies the run has the same ends in either order, and
   only the body whose parts line it changes. With a trough on one body only, the trough stops
   with an end where the face of its body stops. In case A2 of cycle 10a the main roof's `west`
   trough runs to its hip when the main roof is stored first, and it stops at the wing's gable
   wall, at y = 2000, when the wing is. No cheap rule avoids this. To let the body with a
   trough keep the surface, `keepsShared` would have to read the gutters. That changes the
   faces and lines that section 6.2 gives, and two bodies with troughs of two sizes would still
   need the order. ADR-0291 states the limit.

   Shared helpers move out of `joined-roof-eaves.ts` in a BLUE step if both files need them.
   The hiding solids do not change.

7. **Plan style.** `gutter` lines take `CREASE_STYLE` on the host floor. On the floor above,
   gutter floors are filled with the plane fill and the lines are drawn as the other lines are.
   A trough that stops on a hip, a rake, or a wall needs no extra line: the hip, rake, or
   abutment line already closes it in the plan.
8. **Liner look.** A registry `core/registries/gutter-liners.ts` gives each liner a name and a
   color (table in cycle 11). `RoofSceneNode` gains `gutterLiners: Readonly<Record<string,
GutterLiner>>`, the liner of each edge that has gutter parts, by edge id. The engine has one
   surface role for each liner, `` `gutterLining-${GutterLiner}` ``, from
   `gutterLiningRole(liner)`, `THREE.FrontSide`, in the registry's color. A gutter mesh draws
   with the role of its edge's liner and with the roof's lining surface as its ref (decision 13),
   so it shows the liner's color until the roof has a saved lining finish.
9. **Rules** (`core/roof/roof-rules.ts`, checked for every edge): `width > 0 && width <=
MAXIMUM_GUTTER_WIDTH_MM` (600, exported), rule `roof/gutter-width`, sentence `Gutter width
must be above 0 and at most 600 mm`; `depth > 0 && depth < roofThickness()`, rule
   `roof/gutter-depth`, sentence `Gutter depth must be above 0 and below the 200 mm depth of the
eave`; only an edge of kind `eave` stores a gutter, rule `roof/gutter-on-eave`, sentence `Only
an eave can have a gutter`.
10. **Commands.** `SET_ROOF_EDGE_GUTTERS = 'floor/set-roof-edge-gutters'`,
    `SetRoofEdgeGuttersParams { floorId; roofId; gutters: Record<string, RoofGutter | null> }`,
    `setRoofEdgeGutters(floorId, roofId, gutters)`, typed `CommandOf<RoofCommands, typeof
SET_ROOF_EDGE_GUTTERS>` with its entry in `RoofCommands`. Each key is an edge id; a gutter
    sets or replaces, `null` removes. An unknown edge id is `roof/no-such-edge`; an empty record
    is the new rule `roof/edge-gutters-empty`, sentence `A set-roof-edge-gutters command needs an
edge`. One command is one undo step, whether it names one edge or all (ADR-0282).
    The edge kind and form commands drop the gutter of an edge whose new kind is not `eave`
    (cycle 18), so the rule of decision 9 never refuses a change of shape.
11. **Labels.** Group "Gutters", with the hint `A box gutter is a lined trough set into the top
of the roof along an eave. It does not show from the ground.` Checkbox "Box gutters on all
    eaves". Fields "Gutter width" and "Gutter depth" (length fields in the project's units) and
    the select "Liner", whose options are the registry names. Part "By side", with one checkbox
    for each eave side, named as `RoofWallSides` names them ("North side"). Sentences:
    `The gutters differ by side. Edit each one under "By side".`, `The overhang is narrower than
the gutter, so the gutter is narrowed to the overhang.`, and `The eaves have no overhang, so
the roof shows no gutter.`
12. **Schema revision.** Revision 6 of version 19. The bay windows took revision 5 on `main`. If
    another branch takes 6 first, renumber in cycle 1's files, the README line, and the format
    spec sentence.
13. **Gutter lining finish.** The owner chose a finish for the lining now. It follows the roof
    deck, the nearest existing target, in every point below ("What the code does today", 12).
    - **Surface and key.** `SurfaceRef` gains `{ kind: 'roof-gutter'; roofId: string }`. Its key
      is `roof-gutter:<roofId>`, through the case of `roofSurfaceKeyParts` that `roof-deck` and
      `roof-trim` share. The kind is listed in `ROOF_KEY_KINDS`. The schema does not list paint
      keys, so no schema file changes and cycle 1 is as it was.
    - **One target for each roof.** The target covers the floor, sides, and ends of every trough
      of the roof. The deck and the trim are one key for each roof in the same way, the simple way
      of the inspector edits all gutters of a roof together, and a key for each edge would leave
      one behind for each gutter that is removed. The code does not argue for a target on each
      edge: a painted material is cached by key and takes only its name from the role, so one ref
      with several liner roles is safe. A finish for one trough alone can come later as an
      optional `edgeId` on this kind that falls back to the roof's key, as a plane falls back to
      the whole roof.
    - **What shows.** With no saved finish, each trough shows its liner's color (decision 8).
      With one, every trough of the roof shows the saved color and sheen, whatever its liner.
      The stored `liner` does not change, and clearing the finish brings the liner colors back.
      The lining has no fallback to the roof's own finish.
    - **Scene node.** `RoofSceneNode` gains the required `gutterSurface: SurfaceRef`, set by
      `roofSceneNode` to `{ kind: 'roof-gutter', roofId: roof.id }`, beside `trimSurface`. The
      roof node of a porch is a spread of such a node, so it inherits the ref of its generated
      roof; a porch roof has no gutter parts in this stage, so nothing draws or picks it. Stage 2
      replaces it with a ref the porch owns, as `acceptedPorchRoofNode` replaces `trimSurface`.
    - **3D.** Each gutter mesh is a `singleSurfaceMesh` with `ref: node.gutterSurface`. The
      provider then draws the saved finish when the key has one and the liner role's material
      otherwise, and a paint change rebuilds the floor as it does for every surface. No change to
      the provider or the reconciler.
    - **A click in 3D.** `wholeSurfaceOf` maps a `roof-gutter` ref to the whole roof. So the
      first click on a roof targets the whole roof also when it lands in a trough, and a click on
      a lining of the roof that is already selected makes "Gutter lining" the target, as a click
      on a plane or the deck does. `paintTargetForSelection` keeps an active lining of the newly
      selected roof, as it keeps a plane or the deck.
    - **Plan.** No effect. The plan and the exports draw no roof finish; the `gutter` lines keep
      the roof-line ink, and the trough fill on the floor above stays `surfaceFill`.
    - **Finish section.** "Applies to" gains the option "Gutter lining", last in the list, while
      at least one edge of the roof stores a gutter. With it chosen the section shows the color
      picker, no "Roofing" list (`patternFamilyFor('roof-gutter')` is undefined), and, while the
      lining has its own finish, the button "Same as the liner", which dispatches
      `clearSurfacePaint`. With no saved finish no color chip is shown as chosen. Image textures
      from the library reach walls and rooms only today, so none reaches the lining.
    - **When the roof goes.** The remove-roof command and `elements/remove` drop the key with the
      roof's other keys, and one undo restores the roof and the finish, because the kind is in
      `ROOF_KEY_KINDS`.
    - **When the last gutter goes.** The key stays in `paint`, as the key of a deck stays when
      its profile is removed. Nothing draws it, "Gutter lining" leaves the list, and an active
      lining target falls back to "Whole roof". A gutter added later shows the saved finish
      again. This keeps the rule that a roof edit never changes `paint`, so undoing the removal
      of a gutter needs no paint bookkeeping.

## Cycles

| #   | Behavior                                                                                                                      | Test file (new unless noted)                                                                                                              | Production files                                                                                                                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A document with a box gutter on an eave edge validates and round-trips                                                        | `core/format/codec/encode-document-roof-gutter.test.ts` (on the branch, amend)                                                            | `core/model/roof.ts`, `core/model/factories.ts`, `core/roof/create-roof.ts`, `core/scene/overlapping-roof-bodies.ts`, `core/index.ts`, `schema/19/revision-6/`, `schema/README.md`, `core/format/generated/*` |
| 2   | The roof rules refuse a bad gutter and a gutter on an edge that is not an eave                                                | `core/roof/roof-gutter-rules.test.ts` (on the branch, amend)                                                                              | `core/roof/roof-rules.ts`, `core/model/rejection.ts`, `core/index.ts`                                                                                                                                         |
| 3   | Each period has a box gutter width, depth, and liner                                                                          | `core/registries/box-gutter-presets.test.ts` (on the branch, amend)                                                                       | `core/registries/box-gutter-presets.ts`, `core/index.ts`                                                                                                                                                      |
| 4   | A hip roof with the same gutter on every eave gives one trough per eave, mitered                                              | `core/roof/roof-gutters.test.ts` (on the branch, keep)                                                                                    | `core/roof/roof-gutters.ts`, `core/roof/roof-eaves.ts`, `core/roof/roof-geometry.ts`, `core/index.ts`                                                                                                         |
| 5   | A trough ends with an end face at a rake or an abutting edge                                                                  | `core/roof/roof-gutter-ends.test.ts` (on the branch, keep)                                                                                | `core/roof/roof-gutters.ts`                                                                                                                                                                                   |
| 6   | A trough narrows to the overhang, and an eave with no fascia gets none                                                        | `core/roof/roof-gutter-overhang.test.ts` (on the branch, keep)                                                                            | `core/roof/roof-gutters.ts`                                                                                                                                                                                   |
| 7   | The lower faces of eaves with a trough stop at the back line                                                                  | `core/roof/roof-faces-behind-gutters.test.ts` (on the branch, keep)                                                                       | `core/roof/roof-gutters.ts` (or a new `roof-gutter-faces.ts`), `core/roof/roof-geometry.ts`                                                                                                                   |
| 8   | A trough stops with an end face on a hip whose other eave has no trough of its size                                           | `core/roof/roof-gutters-on-some-eaves.test.ts`                                                                                            | `core/roof/roof-gutters.ts`                                                                                                                                                                                   |
| 9   | A trough's back edge is a `gutter` line, drawn light and dashed on the host floor                                             | `core/roof/roof-gutter-lines.test.ts`, `core/scene/roof-plan-gutter-line.test.ts`                                                         | `core/roof/roof-lines.ts`, `core/roof/roof-geometry.ts`, `core/scene/roof-plan-primitives.ts`                                                                                                                 |
| 10  | Joined bodies cut each other's gutter parts and the faces behind them; equal troughs run on around an inside corner           | `core/roof/joined-roof-gutters.test.ts`                                                                                                   | `core/roof/joined-roof-gutters.ts`, `core/roof/joined-roof-geometry.ts`                                                                                                                                       |
| 10a | Every side and end of a joined trough follows its cut floor; like troughs run on along one eave line and through a butt joint | `core/roof/joined-roof-gutter-runs.test.ts`, `core/roof/joined-roof-gutter-stops.test.ts`, `core/roof/roof-gutters-on-some-eaves.test.ts` | `core/roof/joined-roof-gutters.ts`, `core/roof/joined-body-set.ts`, `core/roof/roof-gutters.ts`                                                                                                               |
| 11  | Each liner has a name and a color                                                                                             | `core/registries/gutter-liners.test.ts`                                                                                                   | `core/registries/gutter-liners.ts`, `core/index.ts`                                                                                                                                                           |
| 12  | The gutter lining of a roof is a paint surface with its own key, and it goes with the roof                                    | `core/model/roof-gutter-key.test.ts` (+ retrofits of the tests that list every roof surface kind)                                         | `core/model/paint.ts`, `core/paint/roof-paint-keys.ts`, `core/paint/whole-surface.ts`                                                                                                                         |
| 13  | The roof scene node carries snapped gutter parts, liners, and the lining surface, and follows a gutter edit                   | `core/scene/roof-node-gutters.test.ts`                                                                                                    | `core/scene/roof-scene-node.ts`, `core/scene/merged-porch-roof.ts`                                                                                                                                            |
| 14  | On the floor above, a lower roof fills its gutter floors                                                                      | `core/scene/roof-plan-lower-roof-gutters.test.ts`                                                                                         | `core/scene/roof-plan-primitives.ts`                                                                                                                                                                          |
| 15  | Each liner has its own lining role in its registry color                                                                      | `engine/materials/role-appearance-roof.test.ts` (existing)                                                                                | `engine/materials/material-provider.ts`, `engine/materials/role-appearance.ts`                                                                                                                                |
| 16  | The 3D view builds one lining mesh per gutter part, facing into the trough, in the liner's color or the saved lining finish   | `engine/scene/roof-gutter-builder.test.ts`                                                                                                | `engine/scene/roof-gutter-builder.ts`, `engine/scene-view/roof-element-builder.ts`                                                                                                                            |
| 17  | `setRoofEdgeGutters` sets, replaces, and removes gutters in one undo step                                                     | `core/commands/handlers/set-roof-edge-gutters.test.ts` (+ sample retrofits)                                                               | `core/commands/handlers/roof-commands.ts`, `core/commands/handlers/roof-command-handlers.ts`, `core/model/rejection.ts`, `core/index.ts`                                                                      |
| 18  | An edge that stops being an eave loses its gutter, and one undo gives both back                                               | `core/commands/handlers/roof-edge-kind-drops-gutter.test.ts`                                                                              | `core/commands/handlers/roof-command-handlers.ts`                                                                                                                                                             |
| 19  | `roofGutterFit` says whether the overhang narrows or removes the troughs                                                      | `core/roof/roof-gutter-fit.test.ts`                                                                                                       | `core/roof/roof-gutter-fit.ts`, `core/index.ts`                                                                                                                                                               |
| 20  | "Box gutters on all eaves" adds a gutter to every bare eave and removes them all                                              | `editor/elements/roof/roof-inspector-box-gutters.test.tsx`                                                                                | `editor/elements/roof/roof-gutter-group.tsx`, `editor/elements/roof/roof-inspector.tsx`, `roof-gutter-group.stories.tsx`                                                                                      |
| 21  | Gutter width and Gutter depth edit every gutter of the roof and show a refused value                                          | `editor/elements/roof/roof-gutter-fields.test.tsx`                                                                                        | `editor/elements/roof/roof-gutter-fields.tsx`, `roof-gutter-group.tsx`, stories                                                                                                                               |
| 22  | The Liner select sets the liner of every gutter of the roof                                                                   | `editor/elements/roof/roof-gutter-liner.test.tsx`                                                                                         | `editor/elements/roof/roof-gutter-fields.tsx`, stories                                                                                                                                                        |
| 23  | "By side" adds and removes the gutter of one eave                                                                             | `editor/elements/roof/roof-gutter-sides.test.tsx`                                                                                         | `editor/elements/roof/roof-gutter-sides.tsx`, `roof-gutter-group.tsx`, stories                                                                                                                                |
| 24  | "By side" edits the width, depth, and liner of one eave's gutter                                                              | `editor/elements/roof/roof-gutter-side-fields.test.tsx`                                                                                   | `editor/elements/roof/roof-gutter-sides.tsx`, `roof-gutter-fields.tsx`, stories                                                                                                                               |
| 25  | The inspector shows the fit notice                                                                                            | `editor/elements/roof/roof-gutter-notice.test.tsx`                                                                                        | `editor/elements/roof/roof-gutter-group.tsx`, stories                                                                                                                                                         |
| 26  | The Finish section lists "Gutter lining" for a roof with a gutter, and a lining target survives selecting its roof            | `editor/elements/roof/roof-finish-section-gutter-lining.test.tsx`, `editor/paint/entity-surface.test.ts` (existing)                       | `editor/elements/roof/roof-finish-section.tsx`, `editor/paint/entity-surface.ts`, `roof-finish-section.stories.tsx`                                                                                           |
| 27  | A color chosen for the lining is saved for the lining alone, and "Same as the liner" clears it                                | `editor/elements/roof/roof-finish-section-gutter-lining-finish.test.tsx`                                                                  | `editor/elements/roof/roof-finish-section.tsx`, stories                                                                                                                                                       |
| 28  | The scene harness has a box gutter house                                                                                      | `bridge/react/box-gutter-harness-fixtures.test.ts`, `app/harness-environment.test.ts` (existing)                                          | `bridge/react/box-gutter-harness-fixtures.ts`, `bridge/react/harness-fixtures.ts`, `app/harness-environment.ts`                                                                                               |
| 29  | darwin scene baseline                                                                                                         | `e2e/tests/scene-visual-regression.spec.ts` (existing)                                                                                    | baseline PNG only                                                                                                                                                                                             |
| 30  | Linux scene baseline (orchestrator, after the first push)                                                                     | none                                                                                                                                      | baseline PNG only                                                                                                                                                                                             |
| 31  | Story baselines for the new stories (orchestrator)                                                                            | none                                                                                                                                      | `e2e/stories/__screenshots__/` only                                                                                                                                                                           |
| 32  | e2e journey: all eaves on, edit the width, give the lining a color, take one side off, undo each                              | `e2e/tests/journeys/add-box-gutters-to-a-roof-in-the-inspector.spec.ts`                                                                   | none expected                                                                                                                                                                                                 |

Twenty-nine red, green, blue cycles (1 to 28, and 10a) and four baseline and journey steps (29
to 32). Three of the cycles are new with the lining finish (12, 26, and 27), and two took a part
of it (13 carries the lining surface, 16 draws with it). Cycles 1 to 10 are as they were. Cycle
10a came with the fourth revision. It stands after cycle 10 here and runs at any point after it,
because no later cycle reads how the joined parts are derived. Docs commits
outside the cycles: the format spec after cycle 1; the roofs spec amendments after cycle 27 (see
Records).

## Shared fixtures for the core cycles

They live in `core/roof/roof-gutter-samples-test-support.ts` (on the branch; amended as the table
above says, extended in cycle 8). Build with `createRoof` from `core/index.ts` and derive with
`deriveRoofGeometry(roof, { defaultCeilingHeight: 3000 })`. Point-set and line-set helpers are
`isSamePointSet` and `isSameLineSet` in `core/roof/roof-samples-test-support.ts`. Coordinates are
plan millimeters; y grows north. "The gutter" below is `{ kind: 'box', width: 200, depth: 125,
liner: 'terne' }` unless a size is given.

**Guttered hip** (`gutteredHipRoof()`): id `gutter-hip`, outline counterclockwise `south` (0, 0),
`east` (10000, 0), `north` (10000, 8000), `west` (0, 8000), all `eave`, each with the gutter;
pitch 0.5, overhang 400, rake overhang 400, plate 3000.

- Eave line height 3000 - 0.5 \* 400 = 2800 (front top). Back line 200 in from each eave line,
  at height 2800 + 0.5 \* 200 = 2900 (back top). Floor height 2800 - 125 = 2675. Soffit 2600.
- Footprint x -400 to 10400, y -400 to 8400. Ridge at height 5000 from (4000, 4000) to
  (6000, 4000).
- South floor: (-400, -400), (10400, -400), (10200, -200), (-200, -200) at 2675. East floor:
  (10400, -400), (10400, 8400), (10200, 8200), (10200, -200). North and west by symmetry.
- South front side: from (10400, -400) to (-400, -400), bottom 2675, top 2800 (faces +y, into
  the trough). South back side: from (-200, -200) to (10200, -200), bottom 2675, top 2900
  (faces -y, toward the eave). No ends.
- Faces: south (-200, -200, 2900), (10200, -200, 2900), (6000, 4000, 5000), (4000, 4000, 5000);
  east (10200, -200, 2900), (10200, 8200, 2900), (6000, 4000, 5000); north and west by symmetry.
- `gutter` lines after cycle 9: the four sides of the rectangle (-200, -200) to (10200, 8200) at 2900. The four eave lines, four hips (from the footprint corners), and the ridge are unchanged.

**Guttered gable** (`gutteredGableRoof()`): the same rectangle with `east` and `west` as `gable`
(no gutter on them), rake overhang 300. Footprint x -300 to 10300. South floor (-300, -400),
(10300, -400), (10300, -200), (-300, -200) at 2675. South ends: at x = -300 the quad
(-300, -400, 2675), (-300, -200, 2675), (-300, -200, 2900), (-300, -400, 2800), facing +x; at
x = 10300 the mirror, facing -x. North by symmetry.

**Guttered lean-to** (`gutteredLeanToRoof()`): 4000 by 3000, `south` (0, 0) eave, `east`
(4000, 0) eave, `north` (4000, 3000) abutting, `west` (0, 3000) eave; pitch 0.5, overhang 300,
rake overhang 300, a 150 by 100 gutter on the three eaves. The east and west troughs end at
y = 3000 with an end face each.

**Narrow eave** (`gutteredHipRoof({ overhang: 150 })`): eave line height 2925, trough width 150,
back line on the plate line at height 3000, floor 2800. **No overhang** (`overhang: 0`): no
fascias, so no gutter parts and no clipped faces. **Short eave** (`gutteredShortEaveRoof()`): as
on the branch.

**Mansard** (`gutteredHipRoof({ pitch: 2, profile: { breaks: [{ height: 2000, pitchAbove: 0.5
}] } })`): troughs in the lower planes only; the upper faces and the break lines do not change.

**Hip with gutters on some eaves** (new in cycle 8, `hipRoofWithGutters(gutters)`, where
`gutters` maps an edge id to a gutter; the other edges get none; id `gutter-some`; the same
rectangle, pitch, overhang, and plate as the guttered hip).

- _South only_ (`{ south: the gutter }`). Floors, sides: the south ones of the guttered hip and
  no others. Ends, both with `edgeId: 'south'`: on the south-west hip the corners
  (-400, -400, 2675), (-200, -200, 2675), (-200, -200, 2900), (-400, -400, 2800), facing
  (0.7071, -0.7071, 0); on the south-east hip the corners (10400, -400, 2675),
  (10200, -200, 2675), (10200, -200, 2900), (10400, -400, 2800), facing (-0.7071, -0.7071, 0).
  Faces: the south face of the guttered hip; the east, north, and west faces of the same roof
  with no gutter. Soffits, fascias, and eave ends equal those of the roof with no gutter.
- _South and east, same size._ No end on the south-east hip (an open miter). One end on the
  south-west hip (as above) and one with `edgeId: 'east'` on the north-east hip, corners
  (10400, 8400, 2675), (10200, 8200, 2675), (10200, 8200, 2900), (10400, 8400, 2800), facing
  (0.7071, -0.7071, 0).
- _South 200 by 125, east 150 by 100._ East floor (10400, -400), (10400, 8400), (10250, 8250),
  (10250, -250) at 2700; east back from (10250, -250) to (10250, 8250), bottom 2700, top 2875.
  Four ends: the two south ones of "south only"; with `edgeId: 'east'` on the south-east hip
  (10400, -400, 2700), (10250, -250, 2700), (10250, -250, 2875), (10400, -400, 2800), facing
  (0.7071, 0.7071, 0); and on the north-east hip (10400, 8400, 2700), (10250, 8250, 2700),
  (10250, 8250, 2875), (10400, 8400, 2800), facing (0.7071, -0.7071, 0).
- _South 200 by 125, east 300 by 125 on the narrow eave_ (`overhang: 150`): both narrow to 150,
  so the south-east hip is an open miter with no end.

## Cycle details

Unless a cycle says otherwise, the public surface comes from `core/index.ts`.

### Cycle 1: a document with a box gutter on an eave edge validates and round-trips (core)

Behavior: a project whose roof has an eave edge with `gutter: { kind: 'box', width, depth, liner
}` validates, encodes and decodes with the gutter intact at the current revision (6), and an edge
without a gutter writes no `gutter` key and reads back without one. `createRoof` copies the
gutter of a `NewRoofEdge`. Strict validation refuses an unknown key in the gutter, a `kind` other
than `box`, a missing `width`, `depth`, or `liner`, a width or depth of 0 or less, a liner that
is not in the list, and a `gutter` key on the roof itself.

Public surface: `RoofGutter`, `BoxGutter`, `GutterLiner`, the optional `RoofEdge.gutter` and
`NewRoofEdge.gutter`, `CURRENT_SCHEMA_REVISION` (at least 6), and the helpers that
`core/format/codec/encode-document-roof-profile.test.ts` uses.

RED: amend the round-trip test as the table above says.

GREEN: the types with doc comments citing ADR-0291; `createRoofEdge` copies `gutter` when given;
revision 6 and its line in the revision doc comment; `pnpm schema:generate` publishes
`schema/19/revision-6/vernacular.schema.json` and refreshes the generated validators; one
sentence for revision 6 in `schema/README.md`; exports. The typecheck then fails on
`ROOF_EDGE_COMPARISONS` in `core/scene/overlapping-roof-bodies.ts`: add `gutter` compared by
value (`kind`, `width`, `depth`, `liner`; both absent are equal), never `IRRELEVANT`, so a gutter
edit never reuses a stale joined set.

After BLUE: a `docs:` commit adds `gutter` to the edge of the Roof entry of the format spec: the
field, its keys, the schema bounds, the liner ids, "a writer leaves `gutter` out of an edge that
has none", schema version 19 revision 6, ADR-0291; and the rule bounds in the rules paragraph.
Humanizer pass.

### Cycle 2: the roof rules refuse a bad gutter (core)

Behavior: `checkedRoof` throws for a gutter width of 0, below 0, or above 600, for a depth of 0,
below 0, or at or above 200, and for a gutter on a `gable` or an `abutting` edge, each with the
rule name and sentence of decision 9; it accepts width 600, depth 199, the guttered hip, and a
hip with a gutter on one eave only. `MAXIMUM_GUTTER_WIDTH_MM` is 600.

Public surface: `checkedRoof`, `MAXIMUM_GUTTER_WIDTH_MM`.

RED: amend the test of the rules. `core/commands/testing/roof-rule-samples.ts` holds a sample for
each of `roof/gutter-width`, `roof/gutter-depth`, and `roof/gutter-on-eave` (the sweep wants one per
rule name).

### Cycle 3: box gutter presets (core, registries)

Behavior: `boxGutterPresetFor(period)` returns the table below; an unknown id takes the `unknown`
row. Every entry passes `checkedRoof` on a sample roof whose overhang is at least its width.

| Period                               | Width | Depth | Liner   |
| ------------------------------------ | ----- | ----- | ------- |
| `colonial`, `early-republic`         | 75    | 40    | `lead`  |
| `antebellum`                         | 150   | 100   | `terne` |
| `victorian`, `edwardian`             | 200   | 125   | `terne` |
| `interwar`                           | 175   | 125   | `terne` |
| `postwar`, `contemporary`, `unknown` | 150   | 100   | `epdm`  |

Public surface: `boxGutterPresetFor(period: PeriodId): BoxGutterPreset` (`{ id, width, depth,
liner }`), `builtinBoxGutterPresets`, `BOX_GUTTER_PRESET_REGISTRY_VERSION` (1). Same pattern as
`core/registries/roof-presets.ts`. The registry's doc comment names the sources of ADR-0291 and
says the values are starting points for the owner to check.

RED: amend the test of the presets.

### Cycle 4: a hip roof with the gutter on every eave gives mitered troughs (core)

Behavior: `deriveRoofGeometry(gutteredHipRoof(), floor).gutters` has four floors, four front
sides, four back sides, and no ends, with the corners and heights of the shared fixture; a roof
with no gutter gives `NO_GUTTER_PARTS`, and its soffits, fascias, and eave ends are unchanged.

Public surface: `RoofGutterParts`, `RoofGutterFloor`, `RoofGutterSide`, `RoofGutterEnd`,
`NO_GUTTER_PARTS`, `RoofGeometry.gutters`, `deriveRoofGeometry`.

RED: on the branch, with the support file amended. Its retrofit of
`core/roof/roof-geometry.test.ts` stays.

GREEN: new `core/roof/roof-gutters.ts` with `roofGutters(body, faces, fascias)`, which reads each
edge's gutter from `body`; `roofEaves` returns `gutters`; `deriveRoofGeometry` and
`emptyRoofGeometry` carry them; `deriveJoinedRoofGeometry` passes `roofEaves(body).gutters`
through unchanged for now (cycle 10 cuts them). Write the derivation for one eave at a time from
decision 4, so cycle 8 only adds the test for the hip end.

### Cycle 5: ends at rakes and abutting edges (core)

Behavior: the guttered gable gives troughs on `south` and `north` only, each with two ends at the
rake outset lines; the lean-to gives troughs on `south`, `east`, and `west`, with an end where
`east` and `west` meet the abutting line, and none on the abutting edge. RED: on the branch.

### Cycle 6: the overhang narrows or removes a trough (core)

Behavior: the narrow eave gives troughs 150 wide; `overhang: 0` gives `NO_GUTTER_PARTS`; the
short eave with no fascia gets no trough while the other eaves keep theirs. RED: on the branch.

### Cycle 7: the faces of eaves with a trough stop at the back line (core)

Behavior: as pinned on the branch: the clipped faces of the hip, gable, mansard,
decked mansard, and narrow-eaved hip; the upper faces untouched; and the faces of each roof with
no gutter equal to today's.

GREEN: clip in `deriveRoofGeometry` after `roofEaves`, one eave at a time, using that eave's
trough width; `roofLines` still receives the unclipped faces.

### Cycle 8: a trough stops with an end face on a hip (core)

Behavior: the four cases of "Hip with gutters on some eaves": south only (two ends on the hips,
the three other faces whole, the trim unchanged); south and east of the same size (open miter,
two ends); south and east of two sizes (four ends, two of them back to back on the south-east
hip); and two stored widths that narrow to the same trough width (open miter). In each case no
edge without a gutter has a floor, a side, or an end.

Public surface: as cycle 4, plus the new builder `hipRoofWithGutters` in the support file. Read
`core/roof/roof-gutter-ends.test.ts` for `endAt` and `expectFacing`; move them to the support
file in this RED if both files need them.

GREEN: the end rule of decision 4 for a region edge on a hip. If cycle 4's GREEN already derives
it, this cycle's RED must still fail first; if it passes at once, stop and report instead of
weakening the test.

### Cycle 9: `gutter` lines and their plan style (core, scene)

Behavior: the guttered hip's lines are today's lines plus four `gutter` lines along the back
sides at their top height; the guttered gable adds two; the south-only hip adds one; a roof with
no gutter has no `gutter` line. `roofPlanPrimitives` draws a `gutter` line on the host floor with
`{ stroke: 'lightHiddenLine', dash: 'hidden' }`.

Public surface: `RoofLineKind` (adds `'gutter'`), `deriveRoofGeometry`, `roofPlanPrimitives`.

Retrofit in RED: the `satisfies Record<RoofLineKind, true>` in
`core/roof/joined-roof-lines-test-support.ts` gains `gutter: true`.

### Cycle 10: joined bodies cut gutter parts (core)

Behavior: with a hip main body and a cross-gable wing whose eaves meet it at two inside corners
(adapt the cross-gable sample of `core/roof/joined-roof-samples-test-support.ts`, with the gutter
on every eave of both roofs), from `deriveJoinedRoofGeometry`: (a) each body's front sides cover
exactly the spans of that body's cut fascias; (b) no floor piece has its centroid inside the other
body's plate outline, every floor is level at 2375, and in each square where the two eaves
overlap every sample point lies under exactly one floor: a floor of the main roof on the main
roof's side of the valley, and a floor of the wing on the wing's side; (c) an end whose middle
lies inside the other body is gone and no end stands on a valley, so the wing keeps only its two
ends at the gable and the main roof has none, and each body's back sides run along exactly its
`gutter` lines, so nothing crosses the run at a corner; (d) the lower faces of eaves with a
trough stop at the back line, as cycle 7; (e) the `gutter` lines lie along the remaining back
sides only; (f) with the gutter on the main body only, the wing's parts are empty and its faces
equal today's, and the main roof's `south` trough keeps its floor up to each valley and stops
there with an end; (g) with no gutter on either roof, the joined geometry deep-equals today's
over the existing joined samples; (h) with the two roofs stored in the other order, each roof has
the same floors, sides, and ends; (i) with a 150 by 100 gutter on the wing's eaves and the 200 by
125 one on the main roof, each trough stops with an end on the valley, back to back with the end
of the other.

Cycle 10 is on the branch, test and code. Its cases stay as written, and they stay green
through cycle 10a. Case (a) holds on this sample because its cut floors and its cut fascias
stop at the same points. From cycle 10a on, the front sides are read from the cut floor (decision
6), and cycle 10a pins a case where the two differ. The GREEN note below describes the first cut,
which cycle 10a replaces.

The sample has its plates at 2700, an overhang of 400, and a pitch of 0.5, so every eave line
stands at 2500. The two squares are x 2600 to 2800 and x 7200 to 7400, both y -400 to -200. The
west valley runs from (2600, -400) through (2800, -200), and the east valley from (7400, -400)
through (7200, -200). The valley ends of cases (f) and (i):

| Valley end              | On the eave line | On the back line | Floor | Top, eave line | Top, back line | Faces, in plan     |
| ----------------------- | ---------------- | ---------------- | ----- | -------------- | -------------- | ------------------ |
| Main `south`, west      | (2600, -400)     | (2800, -200)     | 2375  | 2500           | 2600           | (-0.7071, 0.7071)  |
| Main `south`, east      | (7400, -400)     | (7200, -200)     | 2375  | 2500           | 2600           | (0.7071, 0.7071)   |
| Wing `west`, 150 by 100 | (2600, -400)     | (2750, -250)     | 2400  | 2500           | 2575           | (0.7071, -0.7071)  |
| Wing `east`, 150 by 100 | (7400, -400)     | (7250, -250)     | 2400  | 2500           | 2575           | (-0.7071, -0.7071) |

The main roof has the two main rows in case (f) and in case (i). In case (i) the wing has the two
wing rows and its two ends at the gable, now 150 wide: `west` from (2600, -1300) to (2750, -1300)
and `east` from (7400, -1300) to (7250, -1300), with the heights of the wing rows, facing north.

RED: on the branch. Its floor check at the corners allows no floor at all, so it
passes with the hole. The test author changes it as follows before its GREEN runs, and touches no
other case:

1. In "lays no trough floor inside the other roof, and none over another at the corners", split
   `AT_THE_CORNERS` into the points on the main roof's side of the valleys, (2650, -300),
   (2700, -250), (7350, -300), and (7300, -250), and the points on the wing's side, (2700, -350),
   (2750, -300), (7300, -350), and (7250, -300). Replace the last loop, which only asserts that
   no point is covered by both roofs, with: a point on the main roof's side is covered by the
   main roof's floors and not by the wing's, and a point on the wing's side the reverse. Add
   that every floor of both roofs has `height` 2375. Rename the case to say "exactly one floor".
2. The case of the ends keeps its assertions (the wing has exactly `WING_ENDS`, the main roof
   `[]`). They now also pin that no end stands on a valley between two equal troughs.
3. In "draws gutter lines along the remaining back sides", add that the roof's `back` sides,
   taken as plan lines at their `top` and without regard to direction, are the same line set as
   `backs`. With case (a) this shows that no side stands anywhere else.
4. In "has no gutter parts and whole faces beside a roof that has a gutter", add that the main
   roof has exactly two ends, the two main rows of the table (`endAt` and `expectFacing` with
   the heights 2375, 2500, and 2600), that the four points on the main roof's side are covered
   by its floors, and that the four points on the wing's side are not.
5. New case (h): the project `oneStory([wing, main])` with the same two guttered roofs gives each
   roof the same `gutters` as `GUTTERED_PAIR` does (compare as sets if the order of the pieces
   differs).
6. New case (i): the main roof with `HOUSE_GUTTER` and the wing with a `terne` box gutter of
   width 150 and depth 100 on its eaves. The main roof has exactly the two main rows as ends.
   The wing has exactly four ends: the two wing rows and the two gable ends above. The
   points on the main roof's side are covered by the main roof's floors only; (2700, -350) and
   (7300, -350) by the wing's floors only; (2780, -330) and (7220, -330), which lie on the wing's
   side past its back line, by no floor. The wing's faces have a corner at (2750, -250, 2575)
   and at (7250, -250, 2575), and the main roof's faces at (2800, -200, 2600) and
   (7200, -200, 2600).

GREEN: new `core/roof/joined-roof-gutters.ts` with the cut of decision 6 as the third revision
had it (floors as now; sides by the regions hidden at their top; ends on valleys only);
`deriveJoinedRoofGeometry` cuts the gutter parts, clips the faces from `facesIn`, and appends the
gutter lines to `linesAmong`. To cancel a pair of valley ends a body needs the candidate ends of
the others; derive them with the same function, or keep them on the `JoinedBodySet` so each is
derived once.

### Cycle 10a: every side and end of a joined trough follows its cut floor (core)

Behavior: decision 6 as revised. In the joined geometry (`joinedGeometryOf(project, roofId)` of
`joined-roof-gutters-test-support.ts`), the sides and ends of every trough are read from the
edges of its cut floor, and an end is left off where a like trough continues past the edge. The
cases come from the review of cycles 1 to 11 (must-fix 1 and 2, should-fix 3 and 4, consider 7).
Each number below was derived with the rule on the floor cut that is on the branch.

Every project is `oneStory([...])` with the roofs in the order given. All roofs have the sample
pitch 0.5, overhang 400, and plate 2700, so every eave line lies 400 outside its wall, at a
height of 2500. "The gutter" is `HOUSE_GUTTER` (200 by 125): floor 2375, front top 2500, back
top 2600 (`TROUGH_HEIGHTS`). "The small gutter" is a `terne` box gutter of width 150 and depth
100: floor 2400, front top 2500, back top 2575. A roof gets a gutter with
`gutteredOnEveryEave(roof, gutter)`. An end is given as its point on the eave line, its point on
the back line, and the plan direction it faces, for `endAt` and `expectFacing` of
`roof-gutter-samples-test-support.ts`. "Exactly" means that the roof has these ends and no
others. A roof with no gutter has `NO_PARTS`.

New roofs, in a new `core/roof/joined-roof-gutter-runs-test-support.ts`, each built with
`roofOfCorners(id, corners)` of `joined-roof-samples-test-support.ts`. The kind at a corner is the
kind of the edge that starts there, and the edge ids are `south`, `east`, `north`, `west` in the
order of the corners.

- `alignedWingRoof()`, id `roof-aligned-wing`: (0, 2000) `gable`, (4000, 2000) `eave`,
  (4000, 10000) `gable`, (0, 10000) `eave`. Its `west` eave line is x = -400, the line of the
  main roof's `west` eave. Its rakes are at y = 1700 and y = 10300.
- `eaveRowRoof(id, fromX, toX, westKind, eastKind)`: (fromX, 0) `eave`, (toX, 0) `eastKind`,
  (toX, 6000) `eave`, (fromX, 6000) `westKind`. Its eaves are `south` and `north`. The lint rule
  allows three parameters, so pass the two kinds or the two x values as one object.
- `flushRowRoof(...)`: the same roof with `rakeOverhang: 0` (spread the roof and set the field),
  so its troughs stop on its end walls.
- `lowWingRoof()`, id `roof-low-wing`: (-4000, 1500) `eave`, (2000, 1500) `gable`, (2000, 4500)
  `eave`, (-4000, 4500) `gable`. Its west rake is at x = -4300.
- `turned(roof, degrees)`: the same roof with the `start` (x, y) of every outline edge moved to
  (x cos a - y sin a, x sin a + y cos a). `movedNorth(roof, distance)`: the same roof with the
  distance added to the y of every `start`.

"The main roof" is `mainRoof()`, id `roof-sample`, the hip from (0, 0) to (10000, 6000).

**A. One eave line.** The main roof and the aligned wing. The main roof's `west` trough stops at
its north-west hip, on the line from (-400, 6400) to (-200, 6200), where the wing hides the main
roof's north eave.

- _A1, the gutter on both, in the orders [main, wing] and [wing, main]._ The main roof has no
  end. The wing has exactly two, at its north rake: `west` with eave (-400, 10300), back
  (-200, 10300), facing (0, -1), and `east` with eave (4400, 10300), back (4200, 10300), facing
  (0, -1). In [main, wing] the point (-300, 6250) is covered by a floor of the main roof and by
  none of the wing, and (-300, 6350) the reverse. In [wing, main] the same holds for
  (-300, 1900) and (-300, 2100).
- _A2, the gutter on the main roof only._ In [main, wing] the main roof has exactly two ends:
  `west` on its hip with eave (-400, 6400), back (-200, 6200), facing (-0.7071, -0.7071), and
  `north` on the valley with eave (4400, 6400), back (4200, 6200), facing (0.7071, -0.7071). In
  [wing, main] it has exactly two: `west` with eave (-400, 2000), back (-200, 2000), facing
  (0, -1), and the same `north` end. In that order its `west` front sides cover exactly the span
  from (-400, -400) to (-400, 2000), bottom 2375, top 2500, and its `west` back sides exactly
  the span from (-200, 2000) to (-200, -200), bottom 2375, top 2600 (one side each, or several
  that join end to end). The two orders differ because the two `west` planes are one shared
  surface (decision 6, "Stored order").
- _A3, the gutter on the main roof and the small gutter on the wing, in [main, wing]._ The main
  roof has exactly the two ends of A2 in [main, wing]. The wing has exactly four, with the
  heights 2400, 2500, and 2575: `west` with eave (-400, 10300), back (-250, 10300), facing
  (0, -1); `west` with eave (-400, 6400), back (-250, 6250), facing (0.7071, 0.7071); `east`
  with eave (4400, 10300), back (4250, 10300), facing (0, -1); `east` with eave (4400, 6400),
  back (4250, 6250), facing (-0.7071, 0.7071).

**B. Butt joint.** Left is `flushRowRoof` with id `roof-row-left` from x = 0 to 5000, west kind
`gable`, east kind K. Right is `flushRowRoof` with id `roof-row-right` from x = 5000 to 10000,
west kind K, east kind `gable`. Run every case with K = `gable` and with K = `abutting`, and run
each of those again with both roofs `turned` by 17 degrees, with every expected point and
direction turned the same way. The named ends:

| Name               | `south`: eave, back          | `north`: eave, back          | Facing  |
| ------------------ | ---------------------------- | ---------------------------- | ------- |
| Left, outer        | (0, -400), (0, -200)         | (0, 6400), (0, 6200)         | (1, 0)  |
| Left, joint        | (5000, -400), (5000, -200)   | (5000, 6400), (5000, 6200)   | (-1, 0) |
| Right, outer       | (10000, -400), (10000, -200) | (10000, 6400), (10000, 6200) | (-1, 0) |
| Right small, outer | (10000, -400), (10000, -250) | (10000, 6400), (10000, 6250) | (-1, 0) |
| Right small, joint | (5000, -400), (5000, -250)   | (5000, 6400), (5000, 6250)   | (1, 0)  |

- _B1, the gutter on the left roof only, in [left, right] and [right, left]._ The left roof has
  exactly its two outer and its two joint ends.
- _B2, the gutter on the left roof and the small gutter on the right, in [left, right]._ The
  left roof has exactly its four ends of B1. The right roof has exactly the four "right small"
  ends, with the heights 2400, 2500, and 2575. The two pairs at x = 5000 stand back to back.
- _B3, the gutter on both, in [left, right] and [right, left]._ The left roof has exactly its
  two outer ends and the right roof exactly its two outer ends.

**C. A rake overhang over an abutting edge.** Left is `eaveRowRoof` with id `roof-row-left` from
x = 0 to 5000 with both kinds `gable`, so its east rake overhang reaches x = 5300. Right is
`eaveRowRoof` with id `roof-row-right` from x = 5000 to 10000, west kind `abutting`, east kind
`gable`. Both have the gutter, in [left, right] and [right, left]. The left roof has exactly two
ends, at its west rake: `south` with eave (-300, -400), back (-300, -200), and `north` with eave
(-300, 6400), back (-300, 6200), both facing (1, 0). The right roof has exactly two, at its east
rake: `south` with eave (10300, -400), back (10300, -200), and `north` with eave (10300, 6400),
back (10300, 6200), both facing (-1, 0). The point (5150, -300) is covered by a floor of the
right roof and by none of the left.

**D. Three roofs on one line.** Three `flushRowRoof`s with both kinds `gable`: `roof-row-a` from
x = 0 to 4000, `roof-row-b` from 4000 to 7000, `roof-row-c` from 7000 to 10000, stored as
[b, c, a].

- _D1, the gutter on all three._ `roof-row-b` has no end. `roof-row-a` has exactly the two
  "left, outer" ends of B. `roof-row-c` has exactly the two "right, outer" ends of B.
- _D2, no gutter on `roof-row-b`._ `roof-row-a` has exactly four ends: the two "left, outer"
  ends, and `south` with eave (4000, -400), back (4000, -200) and `north` with eave (4000, 6400),
  back (4000, 6200), both facing (-1, 0). `roof-row-c` has exactly four: the two "right, outer"
  ends, and `south` with eave (7000, -400), back (7000, -200) and `north` with eave (7000, 6400),
  back (7000, 6200), both facing (1, 0).

**E. Out of line.**

- _E1, a step at a butt joint._ Left is the left roof of B with K = `gable`. Right is the right
  roof of B with K = `gable`, `movedNorth` by 5. Both have the gutter, in both orders. Each roof
  has exactly four ends: its two outer ends (the right roof's are 5 further north: `south` with
  eave (10000, -395), back (10000, -195), `north` with eave (10000, 6405), back (10000, 6205))
  and two short ends at x = 5000, each over the 5 mm that the other floor does not cover. Their
  corners, as x, y, height (compare as a point set, then `expectFacing`):
  - left `south`: (5000, -400, 2375), (5000, -395, 2375), (5000, -395, 2502.5),
    (5000, -400, 2500), facing (-1, 0);
  - left `north`: (5000, 6200, 2375), (5000, 6205, 2375), (5000, 6205, 2597.5),
    (5000, 6200, 2600), facing (-1, 0);
  - right `south`: (5000, -200, 2375), (5000, -195, 2375), (5000, -195, 2600),
    (5000, -200, 2597.5), facing (1, 0);
  - right `north`: (5000, 6400, 2375), (5000, 6405, 2375), (5000, 6405, 2500),
    (5000, 6400, 2502.5), facing (1, 0).

  With the right roof `movedNorth` by 0.5 in place of 5, each roof has exactly its two outer ends
  (the right roof's at y = -399.5 and -199.5, and at y = 6400.5 and 6200.5).

- _E2, walls out of line._ The main roof and `legBRoof()` (id `roof-leg-b`, from (0, 0) to
  (4000, 10000), every edge an eave) with the gutter on both, in both orders: neither roof has
  an end (an L-shaped house with one gutter all around). The main roof and
  `legBRoofWithWestWallOutOfLine(10)` with the gutter on both, in both orders: neither roof has
  an end. The main roof with the gutter and `legBRoofWithWestWallOutOfLine(40)` with none, in
  both orders: the main roof has exactly one end with the edge id `west`. Its two floor corners
  lie within 1 mm (`VERTEX_TOLERANCE_MM`) in plan of (-400, 5001.6) and (-200, 5000.8), its top
  corners stand over them at 2500 and 2600 (within 1 mm), and it faces (0.004, 1) to two
  decimal places. The cut lies 0.25 mm south of that line with the main roof stored first and
  0.25 mm north of it with the leg stored first, so `endAt` does not fit this case.

**F. A gable wall of another body.** The main body is `eaveRowRoof` with id `roof-row-main` from
x = 0 to 10000 with both kinds `gable` and no gutter. The wing is `lowWingRoof()` with the
gutter. Its eaves run into the west gable wall of the main body at x = 0, under the main body's
rake overhang. In both orders the wing has exactly four ends: `south` with eave (0, 1100), back
(0, 1300), facing (-1, 0); `south` with eave (-4300, 1100), back (-4300, 1300), facing (1, 0);
`north` with eave (0, 4900), back (0, 4700), facing (-1, 0); `north` with eave (-4300, 4900),
back (-4300, 4700), facing (1, 0).

**G. One body, two depths that differ by rounding.** `hipRoofWithGutters({ south: HOUSE_GUTTER,
east: { ...HOUSE_GUTTER, depth: 125.0002 } })` through `geometryOf`: exactly two ends, one with
the edge id `south` and one with `east`, and no end has a corner at (10400, -400) in plan. The
south-east hip is an open miter, as in "South and east, same size" of the shared fixtures.

RED (`test:`): the test files of the table and the support file. Split the cases between the files
as the line limit needs: the runs with no end (A1, B3, C, D1, E2 with the gutter on both) in
`joined-roof-gutter-runs.test.ts`, the stops in `joined-roof-gutter-stops.test.ts`. Case G goes
into `roof-gutters-on-some-eaves.test.ts`, or beside the other single-body cases of the hip miter
if they are in another file. These are expected to fail on the branch: A1 in [main, wing] (an end
on the hip), A2 (no end on the hip in [main, wing]; in [wing, main] the front stops at y = 1700),
A3, B1 and B2 (no end at the joint), the turned cases of B, C, E2 with an offset of 10 and of 40,
F, and G. Some cases may pass already (B3 upright, A1 in [wing, main]). Keep them: they pin the
rule against the next change.

GREEN (`fix:`): in `joined-roof-gutters.ts`, cut the floors of every trough of the joined set
once and keep them where each body can read them (on the `JoinedBodySet`, which also ends the
repeated cut that the review names as should-fix 5). For each trough, take the outer edges of its
cut floor, pass them to `sidesOf` for the fronts and the backs, and put an end on each other edge
over the spans where no like trough continues. `spanInside` of the sample line against the
pieces of the other troughs gives the continued spans. Delete the valley test, the filter by the
sides of the trough's own region, the cancel by four corners, the drop of an own end by its
middle, and the fronts from the cut fascias. In `roof-gutters.ts`, compare the two floor heights
of an open miter within `LENGTH_TOLERANCE_MM` (case G). No test of cycles 1 to 10 changes. Run
the full `core/roof` and `core/scene` suites.

BLUE: as every cycle. The review's should-fix 6 and its other "consider" items are not part of
this cycle.

### Cycle 11: the liner registry (core, registries)

Behavior: `builtinGutterLiners` has exactly one entry for each `GutterLiner`, with the name and
color below, and `gutterLinerFor(liner)` returns it.

| Id             | Name         | Color     |
| -------------- | ------------ | --------- |
| `copper`       | Copper       | `#8c5a3c` |
| `terne`        | Terne (tin)  | `#6e6f6b` |
| `lead`         | Lead         | `#7a7d82` |
| `epdm`         | EPDM rubber  | `#2e2f31` |
| `roofing-felt` | Roofing felt | `#4a4b4d` |
| `asphalt`      | Asphalt      | `#232323` |

Public surface: `GutterLinerEntry { id: GutterLiner; name: string; color: string }`,
`builtinGutterLiners`, `GUTTER_LINER_REGISTRY_VERSION` (1), `gutterLinerFor(liner: GutterLiner):
GutterLinerEntry`. The colors are weathered, unpainted looks: brown copper, dull gray terne,
blue-gray lead, and three blacks.

### Cycle 12: the gutter lining is a paint surface of its roof (core, paint)

Behavior, for `LINING = { kind: 'roof-gutter', roofId: 'r' }`: `surfaceKey(LINING)` is
`'roof-gutter:r'`; it differs from the keys of the whole roof, the deck, and the trim of `r` and
from the lining key of another roof; `surfaceKeyOwnerId('roof-gutter:r')` is `'r'`;
`isRoofPaintKey('roof-gutter:r', 'r')` holds, and it does not hold for `'roof-gutter:r10'` with
`'r'` or the reverse; `wholeSurfaceOf(LINING)` is `{ kind: 'roof-plane', roofId: 'r' }`;
`patternFamilyFor('roof-gutter')` is undefined; `removeRoof` drops a `roof-gutter:r1` entry with
the other keys of `r1` and keeps `roof-gutter:r10`, and one undo restores it; `elements/remove`
of the roof does the same.

Test file: new `core/model/roof-gutter-key.test.ts`, written as `core/model/roof-deck-key.test.ts`
is. Retrofit in RED (each of these lists every roof surface kind, and the first fails the
typecheck in GREEN without it): `REF_OF_EACH_ROOF_KIND` in `core/model/roof-deck-key.test.ts`;
the key table of `core/model/paint.test.ts`; the kinds with no patterns in
`core/registries/surface-patterns.test.ts`; the key lists of
`core/commands/handlers/remove-roof.test.ts` and `core/paint/roof-paint-keys.test.ts`; the roof
refs of `core/commands/handlers/element-remove-parity.test.ts` and `core/scene/roof-edit.test.ts`.

Public surface: the `roof-gutter` member of `SurfaceRef` from `core/index.ts`. GREEN: the member
in `core/model/paint.ts` with its case in `roofSurfaceKeyParts`, the entry in `ROOF_KEY_KINDS`,
and the case in `wholeSurfaceOf`. No schema file changes.

### Cycle 13: the scene node carries the gutter (core, scene)

Behavior: `roofSceneNode` (and `deriveSceneGraph` for a project) gives a roof's node `gutters`
with every point and height snapped to the derived grid, `gutterLiners` with the liner of each
edge that has parts, and `gutterSurface` equal to `{ kind: 'roof-gutter', roofId: roof.id }`; a
node of a roof with no gutter has `NO_GUTTER_PARTS`, `{}`, and the same `gutterSurface`; a merged
porch roof has `NO_GUTTER_PARTS` and `{}`; and in a project with two joined roofs, after the main
roof object is replaced by one with gutters, the next `deriveSceneGraph` (with the cache of the
first) gives the main node gutter floors and the wing node equals a fresh derivation. A change of
liner alone also reaches the node. Read `core/scene/roof-node-profile-reuse.test.ts` for the
cache setup.

Retrofit in RED: fixtures that build a `RoofSceneNode` literal (grep `eaveEnds` in
`core/scene/*test-support.ts`, `engine/scene/roof-node-test-support.ts`, and the tests listed by
that grep) gain `gutters: NO_GUTTER_PARTS, gutterLiners: {}`, and `gutterSurface: { kind:
'roof-gutter', roofId }` with the fixture's roof id.

### Cycle 14: the floor above fills the gutter floors (core, scene)

Behavior: on the floor above, `roofPlanPrimitives` of a roof with gutters gives, besides the
plane pieces, one `surfaceFill` polygon per gutter floor, before the lines; the host floor gets no
fill. A saved lining finish changes neither (decision 13).

### Cycle 15: the lining roles (engine)

Behavior: `role-appearance-roof.test.ts` lists, for each liner of cycle 11, `{ role:
gutterLiningRole(liner), color, side: THREE.FrontSide }`, with the registry color as a number,
and `gutterLiningRole('copper')` is `'gutterLining-copper'`.

Public surface: `gutterLiningRole(liner: GutterLiner): SurfaceRole` from
`engine/materials/role-appearance.ts`. GREEN: the `SurfaceRole` union gains
`` `gutterLining-${GutterLiner}` ``, and `roleMaterialParameters` reads the color from
`gutterLinerFor`, so the registry is the one source of the colors.

### Cycle 16: lining meshes (engine)

Behavior: for a node with the parts of "south 200 by 125, east 150 by 100" and `gutterLiners: {
south: 'copper', east: 'epdm' }`, the roof element builds one mesh per floor (normal up), per
side (normal along the right-hand side of `from` to `to`), and per end (normal into the trough);
each mesh has `userData.surface` equal to the node's `gutterSurface`. With a provider that has no
paint, each mesh has the neutral material of its edge's liner role, so the two troughs differ.
With a `PhysicalMaterialProvider` whose `paint` holds a solid treatment under
`surfaceKey(node.gutterSurface)`, every lining mesh of the node has one and the same material in
the treatment's color, and the trim meshes keep the trim material. A node with `NO_GUTTER_PARTS`
builds no lining mesh and the same object count as today. Assert on colors, not on material
names: a painted material is named after the role of the first mesh that asked for it.

Public surface: `buildRoofGutters(node, materials): THREE.Group` from
`engine/scene/roof-gutter-builder.ts`, and the roof element builder as
`engine/scene-view/roof-element-builder.test.ts` drives it. Helpers in
`engine/scene/geometry-utils.ts` are public. GREEN: each mesh is a `singleSurfaceMesh` with
`role: gutterLiningRole(liner)` and `ref: node.gutterSurface`; the provider does the rest.

The edge overlay draws no line on the front side or on the edges of the floor, except across the
floor at an open miter: a line 1 mm behind the fascia shows through it as dots, because it takes its
depth from the line and not from the fascia. For the same reason it draws no line up the back corner
of a trough at a gable rake, where the end stands 1 mm behind the eave end: not the upright of the
end, and not the same line of the back side. The sloped top of that end stays drawn, and an end at a
hip or against a wall keeps its upright. `RoofGutterEnd.atRake`, set in `endAlong` of
`core/roof/roof-gutters.ts`, tells the builder which ends these are. The builder names
the lines to draw for each mesh with `limitEdgeOverlay` in `engine/scene/edge-overlay.ts`.

### Cycle 17: `setRoofEdgeGutters` (core, commands)

Behavior: dispatching `setRoofEdgeGutters(floorId, roofId, { south: gutter })` sets the gutter of
that edge and no other; a second one replaces it; `{ south: null }` removes the key; one command
with all four eaves sets four gutters and is one undo step; two commands in a row are two steps,
also straight after a `setRoofParameters` of the same roof; an unknown edge id, an empty record,
a gutter the rules refuse, and a gutter for a gable edge each leave the roof as it was, with the
rule names of decisions 9 and 10; `setRoofParameters` and `setRoofOutline` (with the same edges)
keep the gutters; and removing the last gutter of a roof whose lining has a saved finish leaves
`project.paint` as the same object (decision 13).

Public surface: `SET_ROOF_EDGE_GUTTERS`, `SetRoofEdgeGuttersParams`, `setRoofEdgeGutters`, the
dispatcher setup of `core/commands/handlers/set-roof-edge-kind.test.ts`.

Retrofit in RED (lane brief fixture rule): add the `SET_ROOF_EDGE_GUTTERS` sample to
`ROOF_SAMPLES` in `core/commands/testing/floor-command-samples.ts`, a `roof/edge-gutters-empty`
sample to `roof-rule-samples.ts`, and update every sweep that lists or counts commands (grep
`SET_ROOF_FORM` under `core/` and `tests/`).

### Cycle 18: an edge that stops being an eave loses its gutter (core, commands)

Behavior: on the guttered hip, `setRoofEdgeKinds(..., { east: 'gable' })` leaves `east` with no
`gutter` key and the other three gutters as they were; `setRoofForm` to a gable form does the
same for each edge it turns into a gable; an edge set to `abutting` loses its gutter too; one
undo restores the kind and the gutter together; an edge set back to `eave` by a new command has
no gutter.

GREEN: in `withEdgeKinds`, the one helper both commands use.

### Cycle 19: `roofGutterFit` (core)

Behavior: `roofGutterFit(roof)` is `'none'` when no edge has a gutter, `'no-overhang'` when an
edge has one and the overhang is 0, `'narrowed'` when the overhang is above 0 and below the
width of at least one gutter, and `'fits'` otherwise.

Public surface: `type RoofGutterFit`, `roofGutterFit(roof: Roof): RoofGutterFit`.

### Cycle 20: "Box gutters on all eaves" (editor)

Behavior: the roof inspector shows a "Gutters" group with the hint of decision 11 and a checkbox
"Box gutters on all eaves". It is unchecked when no eave has a gutter, checked when every eave has
one, and partially checked (`indeterminate`) when some do. Pressing it while unchecked or partially
checked dispatches one `setRoofEdgeGutters` that gives each eave without a gutter the same new
gutter and names no other edge, so existing gutters keep their width, depth, and liner. The new
gutter starts from `{ kind: 'box', ...boxGutterPresetFor(resolvePeriod(project, floorId)) }` (width,
depth, and liner only, no `id`). When the roof's gutters all have the same width and depth, it takes
both from them; when they all have the same liner, it takes that. The two are separate decisions, so
a roof with one size and two liners gives its size and the preset's liner. Pressing it while checked
dispatches one `setRoofEdgeGutters` with `null` for every eave. Gable and abutting sides are never
named. Use a project period whose preset differs from `unknown` (for example `victorian`).

Public surface: `RoofInspector(props: ElementInspectorProps)` rendered as in
`editor/elements/roof/roof-inspector.test.tsx` with a spy `dispatch`. Add
`roof-gutter-group.stories.tsx` with a roof with no gutter, with gutters on all eaves, and with a
gutter on one eave (story coverage).

### Cycle 21: Gutter width and Gutter depth for the whole roof (editor)

Behavior: while every gutter of the roof has the same width, depth, and liner, the group shows
"Gutter width" and "Gutter depth" with those values; a roof with no gutter shows neither;
committing a value dispatches one `setRoofEdgeGutters` that names every edge with a gutter, with
that value and the rest unchanged; a refused value (width 0 or above 600, depth 200 or more) is
not dispatched, and the field keeps the entry, is marked invalid, and shows the rule sentence of
cycle 2. While the gutters differ in any of the three, the fields are replaced by the sentence
`The gutters differ by side. Edit each one under "By side".` Read `roof-profile-fields.test.tsx`
and `roof-profile-rule-sentence.test.tsx` for the field pattern. Add a story with the fields and
one with the sentence.

### Cycle 22: the Liner select (editor)

Behavior: beside the two fields, a select "Liner" lists the six names of cycle 11 in registry
order and shows the roof's liner; choosing another dispatches one `setRoofEdgeGutters` that names
every edge with a gutter and changes only `liner`. It dispatches no paint command: a saved lining
finish stays and keeps hiding the liner's color until it is cleared.

### Cycle 23: "By side" adds and removes one gutter (editor)

Behavior: the group has a part "By side" (a native `details` element with that summary), closed
unless the gutters differ. It lists one checkbox for each eave side, named as `RoofWallSides` names
the sides, and none for a gable or abutting side. A box is checked when that edge has a gutter.
Checking one dispatches `setRoofEdgeGutters` for that edge alone, with the new gutter of cycle 20.
Unchecking one dispatches `null` for that edge alone.

Public surface: as cycle 20; `roofEdgeFacing` and `namesBySide` name the sides. If the naming
helper of `roof-wall-sides.tsx` is needed, the GREEN moves it to a shared file.

### Cycle 24: "By side" edits one gutter (editor)

Behavior: under each checked side, "Gutter width", "Gutter depth", and "Liner" show that edge's own
values; committing one dispatches `setRoofEdgeGutters` for that edge alone; a refused value behaves
as in cycle 21. Each field's accessible name includes the side ("North side gutter width"), so the
fields of two sides are distinct. A committed width or depth within `entryRoundingMm` of the field's
default unit of another gutter's on the roof takes that gutter's exact value, the nearest one if
several are that close, and a commit that leaves the gutter as it was dispatches nothing. Add a
story with "By side" open and two sides of different sizes.

### Cycle 25: the fit notice (editor)

Behavior: a roof whose `roofGutterFit` is `'narrowed'` shows the first notice sentence of
decision 11, `'no-overhang'` shows the second, and `'fits'` and `'none'` show neither. Add a
story for each notice.

### Cycle 26: "Gutter lining" under "Applies to" (editor)

Behavior, `RoofFinishSection`: a roof with a gutter on at least one eave lists "Gutter lining"
under "Applies to", last, after the planes and the deck; a roof with no gutter does not list it;
choosing it makes `{ kind: 'roof-gutter', roofId: roof.id }` the active surface; while that
surface is active, "Gutter lining" is shown as chosen and no other option is; an active lining of
another roof, or of a roof with no gutter, shows "Whole roof" as chosen. Use the guttered hip,
the hip with a gutter on `south` only, and the same roof with no gutter.

Behavior, `paintTargetForSelection` with one roof selected: an active `roof-gutter` surface of
that roof is kept; an active lining of another roof, or of a roof whose id only starts with the
selected id, gives the whole roof of the selected one.

Public surface: `RoofFinishSection` rendered as in
`editor/elements/roof/roof-finish-section-deck.test.tsx`, and `paintTargetForSelection` as the
block "with a selected roof" of `editor/paint/entity-surface.test.ts` calls it. Add a story to
`roof-finish-section.stories.tsx` with a guttered roof and "Gutter lining" chosen.

### Cycle 27: the finish of the lining (editor)

Behavior, with "Gutter lining" chosen on the guttered hip: pressing a color chip dispatches
`assignSurfacePaint({ kind: 'roof-gutter', roofId }, color, finishId)` and nothing for the whole
roof; when the lining has a saved solid finish, its chip is shown as chosen and pressing it again
dispatches nothing; when the lining has none, no chip is shown as chosen, also while the whole
roof has a finish of its own (the lining does not fall back to the roof); no "Roofing" group is
shown; the button "Same as the liner" is shown only while the lining has its own finish, and
pressing it dispatches `clearSurfacePaint` of the lining; "Same as the roof" is never shown for
the lining.

Public surface: as cycle 26; `distinctSwatches` from
`editor/elements/chimney/chimney-inspector-test-support` and `solidTreatment(color, 'matte')`
build the colors, as `roof-finish-chosen-color.test.tsx` does. Add a story with a saved lining
finish, so the button shows.

After BLUE: the roofs spec `docs:` commit (see Records).

### Cycle 28: the harness house (bridge, app)

Behavior: scene key `box-gutter-house` resolves to an invented two-story house: a 10000 by 8000 main
block (ground floor elevation 0, upper floor elevation 3000, wall height 2700 on each) with a hip
roof on the upper floor (pitch 0.5, overhang 500) that has a 200 by 125 copper gutter on its `south`
and `east` eaves and none on `west` and `north`; and a one-story wing on the ground floor's south
side (the low-y side, toward the camera), 4000 wide by 3500 deep and centered, with a roof whose
south edge is a gable, east and west edges eaves, and north edge abutting the main wall (pitch 0.5,
overhang 300, rake overhang 200), with a 150 by 100 EPDM gutter on both eaves. The house has an open
miter at the main roof's south-east corner, troughs that stop on the south-west and north-east hips
beside the plain eaves, trough ends at the wing's rakes and at the main wall, two liner colors, and
the plan's gutter lines. The 3D scene has its own pose (`BOX_GUTTER_CAMERA_POSE`), which looks down
into the trough at the south-east corner. The test checks `deriveSceneGraph` of the fixture: the
main node has two gutter floors and two ends, the wing node two floors and four ends, the liners are
`copper` and `epdm`, and the key is in `HARNESS_GEOMETRY_SCENE_KEYS`.

Public surface: the pattern of `bridge/react/two-plane-roof-harness-fixtures.ts` and its test.
The fixture names its numbers as constants. The test author may adjust the sizes in RED if a
probe shows a clash, and states the final numbers in the commit body.

The house has no saved lining finish. The harness takes its paint from the `paint=` parameter
(`app/harness-paint.ts`), not from the fixture, and a paint store for one key is not worth a
second baseline: cycle 16 pins the painted lining and the journey pins the Finish section.

### Cycle 29: darwin scene baseline (test(e2e), outside the cycles)

Add `test('renders a house with box gutters to a stable canvas', ...)` to
`e2e/tests/scene-visual-regression.spec.ts`, calling
`captureShell(page, '&scene=box-gutter-house', 'scene-box-gutter-house-webgl.png')`, with a comment
naming what the scene shows. Render with the sandbox off from a fresh build on its own port:
`pnpm build && E2E_PORT=4186 pnpm exec playwright test --project=scene-webgl e2e/tests/scene-visual-regression.spec.ts -g "box gutters" --update-snapshots`.
Look at the PNG before committing: seen from above, the troughs must read as lined channels set into
the top of the roof behind the fascias, and the fascias and soffits must look the same as on a roof
with no gutter. The scene key has a close pose of its own (cycle 28), because the fitted view draws
a trough 1 to 3 pixels wide: with and without gutters, 16 of its pixels differed, and the spec
allows 3840. One capture is enough. It needs a threshold of 0.1, as in
`scene-image-textures.spec.ts`, and not the `SHELL_THRESHOLD` of 0.35. The comparator takes copper
and roofing for the same color at 0.35 (13 pixels differ without the gutters), and at 0.1 it finds
14300, against the 3840 that a ratio of 0.05 allows. So `captureShell` takes an optional threshold.
Run the whole spec once without `--update-snapshots`. Commit:
`test(e2e): pin the box gutter house scene to a baseline`.

### Cycle 30: Linux scene baseline (orchestrator, after the first push)

`gh workflow run refresh-scene-baselines.yml --repo drmrd/vernacular --ref feat/add-box-gutters-to-roof-eaves`,
download the `scene-baselines` artifact, look at the PNG, and commit only
`scene-box-gutter-house-webgl-scene-webgl-linux.png`:
`test(e2e): add the Linux baseline for the box gutter house scene`. The off-hours windowing comes
before the first push.

### Cycle 31: story baselines (orchestrator)

The stories of cycles 20 to 27 need story screenshots, which exist on Linux only. Run `gh workflow
run refresh-story-baselines.yml --repo drmrd/vernacular --ref feat/add-box-gutters-to-roof-eaves`
after the first push (or `pnpm stories:update-snapshots` through Docker before it), copy only the
new `roof-gutter-group` and `roof-finish-section` screenshots into `e2e/stories/__screenshots__/`,
look at each, and commit: `test(e2e): add the story baselines of the box gutter group`. Do this
before the pull request opens.

### Cycle 32: e2e journey (test(e2e))

`e2e/tests/journeys/add-box-gutters-to-a-roof-in-the-inspector.spec.ts`: draw a closed room, arm
the Roof tool, press "Cover this story", select "Roof 1" (as
`make-a-mansard-roof-in-the-inspector.spec.ts` does), check that "Box gutters on all eaves" is
unchecked, "Gutter width" is absent, and "Applies to" has no "Gutter lining", check the box, read
the preset width and depth from the fields, fill a new Gutter width and press Enter, press
"Gutter lining" under "Applies to" (as `finish-a-roof.spec.ts` presses a plane), check that "Same
as the liner" is absent, press a color chip (type a name into "Search colors" first if no chip
shows) and check that the chip is pressed and "Same as the liner" shows, open "By side" and
uncheck one side (the all-eaves box is now partially checked), then undo four times: the side is
back; "Same as the liner" is gone; the width shows the preset again; the box is unchecked, the
fields are gone, and "Gutter lining" is no longer listed. A fifth undo would remove the roof.
Skip WebKit as that spec does. Run it locally from a fresh build on its own port. If the
journey-coverage gate needs a registry entry, add it in the same commit. Commit: `test(e2e): add
box gutters to a roof in the inspector and undo them`.

## Review focus

1. **Bit identity.** Run the full `core/roof` and `core/scene` suites after cycles 4, 7, 8, 10,
   10a, and 13; no existing expectation may move except the named retrofits.
2. **Facing.** Every lining part faces into the trough (sides by the right-hand rule, ends by
   corner order) and the front side is back to back with the fascia, never coplanar and facing
   the same way. Two ends on one hip (two sizes) are back to back.
3. **Faces against parts.** The clipped face edge on the back line and the back side's top meet
   at the same height on the same line; at an open miter the two back lines meet on the hip; at
   a hip end the end's top edge lies on the whole face of the other eave.
4. **Joined cut.** Every side and end is read from the edges of the cut floor: front sides on
   edges on the eave line, back sides on edges on the back line, and an end on every other edge
   except where a like trough continues. No end crosses a continuous run (an inside corner, one
   eave line, a butt joint, walls out of line), every other stop is closed, and no test compares
   four corners. `joined-roof-gutters.ts` never reads `placed.order`. The stored order shows
   only through the floor cut on a shared surface.
5. **The look from below.** Soffits, fascias, and eave ends of a roof with gutters equal those of
   the same roof without (cycles 4 and 8), so nothing shows from the ground.
6. **No porch change.** Nothing under `core/porch/` changes; `mergedPorchRoof` gives no gutter.
7. **Memo.** `ROOF_EDGE_COMPARISONS` compares the gutter by value (cycle 1), and cycle 13 proves
   that a gutter edit and a liner edit on a joined roof are seen.
8. **Undo.** Each committed edit in the Gutters group is one command and one undo step
   (ADR-0282); the e2e journey proves five steps, the lining color among them.
9. **Words.** No text says the gutter is at the bottom or foot of the roof, or that it shows from
   the street.
10. **Lining finish.** Only paint commands write `paint`: no gutter, edge kind, or form command
    touches it (cycle 17 pins the same object). The lining key is in `ROOF_KEY_KINDS`, so it goes
    and comes back with the roof. Every lining mesh carries `node.gutterSurface`, and no trim or
    plane mesh does. The lining never takes the whole roof's finish. `core/scene/porch-roof-node.ts`
    is unchanged, and the lining ref a porch roof node inherits is never drawn.

## Done when

| Issue #1650 acceptance, and the owner's review                                    | Proved by                     |
| --------------------------------------------------------------------------------- | ----------------------------- |
| A roof with box gutters shows the troughs along its eaves in 3D                   | Cycles 4 to 8, 16, 29, 30     |
| Troughs end where the eave ends and turn outside corners                          | Cycles 4, 5, 8, 29            |
| Equal troughs of two joined roofs run on around an inside corner                  | Cycle 10                      |
| Equal troughs of joined roofs run on along one eave line and through a butt joint | Cycle 10a                     |
| A trough is closed wherever no equal trough continues it                          | Cycles 5, 8, 10, 10a          |
| Gable edges and edges against a wall never take a gutter                          | Cycles 2, 5, 18               |
| A roof can have gutters on some eaves and not on others                           | Cycles 1, 8, 17, 23, 28       |
| The roof inspector adds and removes box gutters, all at once or each              | Cycles 17, 20, 23, 32         |
| Width, depth, and liner can be edited                                             | Cycles 21, 22, 24             |
| The Finish section has a "Gutter lining" target with its own saved finish         | Cycles 12, 13, 16, 26, 27, 32 |
| The plan's roof lines show the gutter edge                                        | Cycles 9, 14                  |
| One undo reverses the change; save and reload keep it                             | Cycles 1, 17, 18, 32          |
| A plan saved before the change opens unchanged                                    | Cycles 1, 7, 10               |
| Defaults from a registry, based on period construction                            | Cycles 3, 11, ADR-0291        |
| The model leaves room for other gutter kinds, outlets, and the fall               | Decision 2, "Stages"          |

## Gate

```sh
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
pnpm schema:check
pnpm rgb:audit
```

The orchestrating session runs `pnpm green:proof --commit HEAD` in the background after each GREEN
that touches more than 25 lines of `core/roof/` or any storage, schema, or command code
(ADR-0225), and at least after cycles 1, 4, 7, 8, 10, 10a, 12, and 17. Before landing,
`/clean-code-review` and `/review`.

## Records

- ADR-0291 is revised with this plan. It is in force with the branch and names the questions below
  that are still open.
- After cycle 1: the format spec Roof entry (`docs:`, humanizer).
- After cycle 27: one `docs:` commit for the roofs spec, humanizer pass, citing ADR-0291: 1.3
  drops "gutters" from the out-of-scope list; 4.1 adds `gutter?: RoofGutter` to the `RoofEdge`
  block and a paragraph on it, with the description of "What a box gutter is"; 6.1 adds the
  trough after "The eave of a body is boxed"; 6.2 adds how a trough is cut among joined bodies,
  the rule for its sides and ends, and that the body stored first shows its gutter on a shared
  surface; 6.3 adds the `gutter` line kind; 6.6 adds the
  gutter parts, liners, and lining surface to the roof node; 9.1 adds the `roof-gutter` row
  (`roofId`, key `roof-gutter:<roofId>`), the sentence that a lining with no treatment shows its
  liner's color, the "Gutter lining" option and "Same as the liner", and the note that the key
  stays when the last gutter goes; 10 adds the gutter line and the filled trough on the
  floor above; 11 adds the lining roles; 12.2 adds `floor/set-roof-edge-gutters` and the dropped
  gutter of an edge that stops being an eave; 13 adds the gutter presets and the liner registry
  (pointing at ADR-0291 for the tables and sources); 16 adds the later stages.
- After landing, the knowledge curator checks ADR-0245 and ADR-0284 for lines that say every
  eave is a plain boxed eave and adds a pointer to ADR-0291 where needed.
- File an issue for each row of "Stages" marked 2, 3, or Later when the branch lands. Stages 2
  and 3 go to the milestone the owner names in questions 1 and 3; the rest to `1.0`. The working
  defaults set the order of the work. They do not set a milestone, which needs the owner's
  sign-off.

## Not in this plan

- **Stage 2, porch roofs.** `PorchEdge` gains `gutter?: RoofGutter`, `porchRoofEdge` copies it
  onto the generated roof edge, a rule keeps the edges that share one roof side in agreement, the
  merged porch roof node and `engine/scene/porch-cover-builder.ts` carry and draw the parts, the
  porch inspector gets the same group, and the porch's finishes get a lining target with a ref
  the porch owns (decision 13). About nine cycles and its own baselines and journey.
- **Stage 3, outlets and the fall.** Optional `outlets` on a gutter (each with an id, a position
  along the edge, and a kind: a downspout, or an outlet through a parapet into the head of a
  downspout) and an optional `fall`. Runs are derived by walking troughs that are joined at open
  miters; each point drains to the nearest outlet of its run; the plan draws fall arrows and
  outlet symbols; the trough floor slopes; the inspector warns when the low end reaches the
  soffit. A gutter with no outlet stays level.
- **A finish for one trough alone.** Stage 1 has one lining finish for each roof. An optional
  `edgeId` on the `roof-gutter` kind, with a fallback to the roof's key, is additive.
- **Patterns and image textures on a lining.** The lining takes a plain color with a sheen. A
  metal seam pattern needs its own pattern family, and library textures reach walls and rooms
  only.
- **The lining finish in the plan and the exports**, which draw no roof finish today.
- **Removing the saved lining finish with the last gutter.** It stays, as a deck's finish stays
  (decision 13). A sweep would make every command that removes a gutter also write `paint`.
- **The saved lining finish in the scene baseline** (cycle 28).
- **Other gutter kinds** (hung half-round and ogee gutters), **downspouts as 3D objects**, and
  **leader heads**. New members of `RoofGutter` and new parts.
- **A stepped junction between two sizes.** Stage 1 closes each trough on the hip, the valley, or
  the joint, which leaves a thin wall between two troughs of different sizes at a corner or a
  butt joint.
- **A gutter along part of an edge**, and box gutters **behind a parapet, in a valley, or at the
  break of a mansard**.
- **A face of another joined body that dips into a trough.** The hiding solids count the trough
  as solid, so that face stays hidden and the trough keeps its whole floor.
- **A trough end in the plane of another body's fascia.** A trough that runs under the boxed
  eave of another body is cut on that body's fascia line and gets its end there (decision 6).
  The joined eaves cut that fascia only along the wall of the lower body, so beside the wall the
  end and the fascia lie in one plane and face the same way, over a triangle at most one trough
  wide. The two can flicker there. No cycle pins this case.
- **A choice of which roof's gutter shows on a shared surface.** The body stored first shows its
  face and its gutter there (decision 6, "Stored order"). A rule that favors the body with a
  trough changes which face shows, in section 6.2 of the roofs spec.

## Decisions for the owner

Three questions are open. Each has the recommended answer first, and the recommended answer of
each is the **working default**: the plan above follows it, the work goes on without waiting, and
a different answer changes only what its question says.

Already ruled and built into the plan: the inspector edits width and depth; a new roof starts
with no gutter; a roof can have gutters on some eaves only; and the lining gets a finish choice
now, as a "Gutter lining" target in the roof's Finish section with its own saved finish
(decision 13). That last ruling was question 2 in the first revision of this plan. It is settled,
so it is gone from this list; the other questions keep their numbers, so earlier notes still
point at the right one.

The six liners and the liner of each period are starting values. Tell us if a liner is missing
or a period's starting liner is wrong.

### 1. When do porch roofs get box gutters?

A porch in Vernacular is its own element. Its roof is generated from the porch's settings, not
drawn as a roof, so it does not get the new gutter controls by itself. A porch roof, a mansard
porch roof included, is a common place for a box gutter. The earlier reason to wait is gone: the
mansard porch work has landed.

- **A. In a second pull request, straight after this one, inside 0.5.0 (recommended; working
  default).** The trough geometry of this plan is reused as it is. The second pull request adds
  the gutter to the porch's edges, the porch rules, the porch's 3D builder, the porch inspector,
  and a lining target among the porch's finishes: about nine cycles. The first pull request stays
  reviewable and lands sooner.
- **B. In this pull request.** One landing, but about 37 cycles in one review instead of 28, and
  roof gutters wait for the porch work.
- **C. After 0.5.0.** Frees time now; porches, where box gutters are common, stay without them
  for a release.

### 3. When do outlets and the fall come?

A box gutter is laid to a slight fall (you quoted 1:200 to 1:400, which is 25 to 50 mm over a
10 m eave) toward an outlet, and one gutter can fall in several directions to several outlets or
drain around a corner into the next edge's gutter. This plan draws the trough floor level and
has no outlets. The fall is hidden inside the trough: it does not show from the ground and barely
shows in the 3D view. Its real place is the plan, as fall arrows and outlet symbols.

- **A. Third, after porches (recommended; working default).** Outlets become stored objects on a
  gutter, the app works out which way each stretch falls, the plan draws arrows and outlet
  symbols, and the trough floor slopes. About ten cycles. Nothing saved before then changes
  meaning.
- **B. Second, before porches.** Better drawings sooner; porch roofs wait.
- **C. In this pull request.** About 38 cycles in one review, and the first gutters land later.
- **D. Outlets as plan symbols only, never a sloped floor.** Cheaper (about six cycles), but the
  3D trough stays level for good and the depth at an outlet is never checked against the soffit.

### 4. Where do the simple way and the detailed way live?

You suggested a simple way that adds box gutters around a roof and a detailed way that makes
them one at a time with more settings.

- **A. Both in the roof inspector (recommended; working default).** "Box gutters on all eaves"
  adds or removes them in one step, and three fields edit them together. A "By side" part lists
  the eaves; each can be turned on or off and given its own width, depth, and liner. No new tool
  to learn.
- **B. The simple way in the inspector, and a plan tool for the detailed way.** With the tool
  armed, a click on an eave in the plan adds or removes its gutter. More direct on a large roof,
  but about four more cycles (the tool, hit-testing eaves, a preview, a journey), and the fields
  still live in the inspector.
- **C. The simple way only for now.** Drops cycles 23 and 24. A roof with gutters on some eaves
  could then only come from changing a side to a gable and back.
