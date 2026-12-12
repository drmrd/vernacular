# Porches, core model and derivation: implementation plan

> Execution: role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`. One behavior per cycle. The
> test author never reads implementation source and the implementer never reads test source.
> Every cycle ends with a `refactor:` commit, empty when the review finds nothing.

**Goal:** a floor can hold porches, the five porch commands edit them with undo, and `core/`
derives the deck, apron, columns, piers, beam, ceiling, railing, steps, and porch roof of each
one. No view draws a porch yet. Issue #79, slice 2 of the design.

**Spec:** `docs/specs/2026-12-04-roofs-and-porches.md`, sections 4.2, 4.4, 5, 8.1, 9.1, 12.2,
12.3, 12.4, 14.2, and 14.4. Decision records: ADR-0245 (the porch is one parametric entity),
ADR-0246 (beta scope, the view gate), ADR-0178 (additive revisions), ADR-0179 (rules live in
handlers), ADR-0254 (empty lists are absent), ADR-0255 (core lands as pure functions ahead of the
views), ADR-0256 (the roof footprint). This plan writes ADR-0259.

**Architecture:** pure TypeScript in `core/` only. `Floor.porches` holds porches. A porch is
checked by `checkedPorch` in its handlers, and its parts come from pure functions in
`core/porch/` that take the porch, the host floor, and the grade. The porch roof is not a new
kind of geometry: `porchRoof` turns the porch into a `Roof` and the existing roof derivation does
the rest, so the porch roof also answers `roofSurfaceHeightAt`.

**Tech stack:** TypeScript, Vitest, fast-check 4.10.2, the generated JSON schema and validators
(`pnpm schema:generate`).

Line numbers below are as of `main` at `51635f588`.

## What lands and what waits

Lands: the `Porch` type and `Floor.porches` at revision 5 of version 18, with the plate height
and the wall tie on the porch; the factory; the porch rules; the four porch paint kinds; the five
porch commands with undo, coalescing, and paint cleanup; the derivation of every porch part; the
porch roof in `roofSurfaceHeightAt`; the encoder drop of an empty `roofs` list (#1321); ADR-0259,
the format specification entry, and the roofs and porches spec edits that the rulings need.

Waits for the view wiring (#688, #689) or a later lane: the scene graph field, the 3D builders,
the plan symbols and the SVG export, the Porch tool and inspector, the notices, texture frames
and UVs (#1272), the porch presets (ruling 3), and the hidden-part derivation between a porch
roof and the main roof (slice 3). The "Views" section lists what those lanes take from core.

| Acceptance line of section 14.2                          | Where                                                 |
| -------------------------------------------------------- | ----------------------------------------------------- |
| 1. A rectangle along the front wall becomes a porch      | cycles 1, 2, 5, 16 (the tool and the wall snap wait)  |
| 2. Column count follows the spacing; columns flank steps | cycle 11                                              |
| 3. Piers above 0 put columns on piers; railing on piers  | cycles 12, 14                                         |
| 4. The number of risers follows the deck height          | cycle 15                                              |
| 5. Floor, ceiling, roof, and each part take finishes     | cycle 4 holds the keys; the resolver and views wait   |
| 6. The plan shows deck, columns, piers, treads, railing  | waits for the view wiring; cycle 17 holds the content |
| 7. Removing and undoing restores the porch and finishes  | cycle 6                                               |

## Global constraints

- `core/` imports no React, no Three.js, and no DOM global. Every file in this plan is in
  `core/`, `tests/format/`, `schema/`, or `docs/`.
- The test author does not read implementation bodies, and the implementer does not read test
  files. Each cycle lists the files that may change. An agent that needs another file stops and
  reports.
- A RED that changes a shared fixture or adds a registered command greps every test that
  enumerates commands or types (`core/commands/extensions-survive.test.ts`,
  `core/commands/commands-keep-schema.test.ts`, `core/commands/entrance-every-command.test.ts`,
  `tests/format/known-keys.test.ts`), updates the fixtures under `core/commands/testing/`, and
  runs `pnpm typecheck`.
- The schema change is additive: `schemaVersion` stays 18, `schemaRevision` becomes 5, there is
  no migration step and no version fixture (ADR-0178). Cycle 1 writes the field at revision 5
  from its first commit. If another lane takes revision 5 on `main` before cycle 1 lands, stop
  and ask for the number before rebasing: a rebase that moves the field into an existing
  revision breaks `green:proof` for the first GREEN commit. Cycle 2a changes the porch fields
  inside revision 5, which no release and no `main` commit has published: `pnpm schema:generate`
  rewrites `schema/18/revision-5/vernacular.schema.json` in place, and the drift guard compares
  against that file. If revision 5 reaches `main` before cycle 2a lands, stop and ask.
- After each GREEN, the orchestrating session runs `pnpm green:proof --commit HEAD` in the
  background with the sandbox off (ADR-0225). GREEN adds no line that its RED does not execute.
- Lint limits: 40-line functions, 300-line files, three parameters, nesting of three, complexity
  of 10, no nested ternary, and no magic number other than -1, 0, 1, 2, and 100 in production
  source. Name every other number. `roof-command-handlers.ts` is 167 lines today; the porch
  handlers go in their own files.
- Handlers reassign `state.floors` and `state.paint` whole, because the inverse capture records
  only the root keys (section 12.3). A handler throws an `Error` that names the broken rule
  (ADR-0179). `mapTargetFloor` rebuilds the one floor.
- Heights are millimeters above the host floor's finished floor unless a name says "world".
  Derived plan coordinates are snapped to `DERIVED_COORDINATE_GRID_MM`.
- Property tests pin a seed and a run count as constants at the top of the file, as
  `core/roof/roof-faces-properties.test.ts` does (#1297).
- Run one test file with `pnpm exec vitest run --project unit <path>`.
- New public names are exported from `core/index.ts`, grouped with the roof exports.
- Commit subjects are Conventional Commits, at most 100 characters, plain English, with no
  milestone code or cycle number and no trailer. No agent runs `git stash` or `--no-verify`.
- Text in files: US English, no em-dash, no name of another product, and no real house.
- Local gate for each pull request: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`,
  `pnpm test`, `pnpm build`, `pnpm schema:check`, `pnpm rgb:audit --range origin/main..HEAD`.
  Then `/clean-code-review` and `/review`, and a merge commit after `ci-complete`.

## Decisions this plan makes

ADR-0259 records 1 to 13 and the rulings of 2026-12-07 (see "Rulings" at the end).

1. **Types sit in `core/model/porch.ts`,** imported by `core/model/types.ts`, as `roof.ts` is.
   The factory sits in `core/porch/create-porch.ts`. The types are those of spec section 4.2
   with two changes from the rulings, made in cycle 2a: `plateHeight?` sits on `Porch`, not on
   `PorchRoof` (ruling 6), and `Porch` gains `wallTie?: PorchWallTie`, with
   `PorchWallTie = 'column' | 'ledger'` (ruling 2). Both are optional, and absence means the
   default: the host floor's wall height, and `column`. That is the style of every other optional
   field of the lane (`name`, `supports`, `railing`, `roof`, `PorchEdge.roofEdge`,
   `Roof.plateHeight`): an absent key has a stated meaning, and `createPorch` writes no key for an
   absent option. A required `wallTie` with a factory default would make every file author,
   fixture, and sample write `column` for the common case.
2. **The porch roof is a derived `Roof`.** `porchRoof(porch)` gives a roof with the porch id, one
   edge for each porch edge with the same id and start, the edge's `roofEdge` or else
   `abutting` for an attached edge and `eave` for an open one, the stored pitch and overhang, a
   rake overhang equal to the overhang, and the porch's `plateHeight` when there is one, so the
   roof sits on the plate that the beam carries (decision 7). It goes through `checkedRoof` and
   `deriveRoofGeometry` as it is. The roof rules (at least one eave, pitch, overhang, plate
   height, the supported extent) therefore hold for a porch roof with the same limits.
3. **A porch id is unique across every porch and every roof on every floor.** The porch roof
   carries the porch id as its `roofId`, so a consumer keyed by roof id must never see two
   bodies with one id. `floor/add-roofs` also refuses an id that a porch holds. No porch id,
   edge id, or steps id contains a colon.
4. **More rules than section 4.4 lists:** every number is finite; edge ids and steps ids are
   unique within a porch; a porch has at least one `open` edge; `deckDrop` is 0 or more; in
   `supports`, `columnWidth`, `maximumSpacing`, and `pierWidth` are above 0 and `pierHeight` is 0
   or more; the porch `plateHeight`, when present, is above 0, with a roof or without one;
   `railing.height` is above 0; a flight's `width` and `treadDepth` are above 0; two
   flights on one edge do not overlap; and the column line (decision 6) keeps every edge at least
   one pier width long, so a porch too small for its piers is refused. A porch with no roof
   still keeps its corners inside the supported extent.
5. **Reversing a clockwise outline moves the flights with it.** `checkedPorch` winds the outline
   counterclockwise as the roof rules do: edges keep their ids and kinds, each takes the start of
   the edge after it, and each flight's `position` becomes `edgeLength - position`, so a flight
   stays where it was in plan.
6. **Where the supports stand.** The column line is the outline moved inward by half the pier
   width on every edge; its corners are the intersections of neighboring moved lines. A station
   stands at each end of every open edge, on the column line, so a corner between two open edges
   has one station. Where an open edge meets an attached edge, `wallTie` decides (ruling 2). With
   `column`, the default, the station is the column line corner, set in half a pier width from
   the wall line, and a column stands there. With `ledger`, the station is a wall end: the point
   where the open edge's column line meets the attached edge's own line, the wall line. No column
   and no pier stand at a wall end; the beam bears on a ledger there, and the beam and the
   railing run to it. A flight splits its edge at two flank stations,
   `position ± (width / 2 + pierWidth / 2)` along the edge, so the pier faces line up with the
   sides of the flight. A flank station closer than one pier width to another station of the same
   edge, a wall end included, is dropped. Each gap between neighboring stations, a gap that ends
   at a wall end included, except the gap a flight runs through, is divided into
   `ceil(length / maximumSpacing)` equal bays. Every station other than a wall end is a column.
   With no supports the stations stand on the railing line of decision 7 instead, and a wall end
   is where that line meets the wall line; no station is a column.

   Cycle 11 rule, decided by the controller and kept by the owner on 2026-12-11: a flank station that lies strictly within another flight's span, widened by half a pier width on each side, is dropped. When two flights stand closer than one pier width, both inner flanks go and the stretch between the outer flanks becomes one flight gap. At exactly one pier width apart the two inner flanks coincide and the flights share one pier. Tests: `core/porch/porch-stations-flights.test.ts`.

7. **Each part comes from its own field** (ruling 6). The plate height is the porch's
   `plateHeight`, or the host floor's wall height (`defaultCeilingHeight`) when it is absent,
   with a roof or without one. `supports` alone gives the columns, the piers, and the beam: the
   columns rise to the beam bottom and the beam top is at the plate height, so the user can build
   the deck, then the columns and railing, and the roof in a later sitting. Supports and no
   `roof` give an open frame: columns, piers, and beam, and no ceiling. With no `supports` there
   are no columns, no piers, and no beam, with a roof or without one, and the railing stands on a
   line 50 mm inside the deck edge; a stoop is a deck with no supports. The ceiling derives only
   with a roof, at the plate height. With a roof and no supports the roof and ceiling still derive
   (a door hood on brackets). With no `railing` there is no railing.
8. **Removing the last porch removes the `porches` key** of the floor, and the encoder drops an
   empty `porches` list from each floor it writes (ADR-0254). Cycle 2b gives an empty `roofs` list
   the same drop (ruling 4, #1321). Only removal cleans paint keys; an outline edit leaves the
   `porch-roof` key of an edge that left the outline, as roof edits do.
9. **Every edit that breaks a rule throws, including an outline edit that leaves a flight
   outside its edge or on an edge that is no longer open** (ruling 5). The tool clamps or moves
   the flight before it sends the outline.
10. **Placeholder sizes,** named in `core/porch/porch-dimensions.ts`: deck thickness 150 mm, beam
    depth 200 mm, the bottom rail 75 mm above the deck, a rail 50 mm deep, balusters 40 mm
    square with a clear gap of at most 100 mm, and the 50 mm railing inset of decision 7. The
    largest riser is 190 mm (spec section 8.1).
11. **Steps:** `riserCount = ceil(rise / 190)` where the rise is the deck top above grade;
    `riserHeight = rise / riserCount`; the flight has `riserCount - 1` treads outward from the
    deck edge, because the deck is the top tread. Tread `i` (from 1) covers the band from
    `(i - 1) * treadDepth` to `i * treadDepth` out from the edge, has its top at
    `deckTop - i * riserHeight`, and is solid down to grade. A rise of 0 or less gives a flight
    with `riserCount` 0 and no tread.
12. **Paint keys of derived pieces** (ruling 1 for the roof trim): deck top
    `porch-floor`; ceiling `porch-ceiling`; each roof plane `porch-roof:<porchId>:<eaveEdgeId>`
    falling back to `porch-roof:<porchId>`; columns, piers, steps, and railing their own
    `porch-part`; beam, apron, deck sides, soffit, fascia, and any gable-end wall of the porch
    roof `porch-part:<porchId>:trim`.
13. **No scene graph field.** As ADR-0255 did for roofs, `derivePorchGeometry` holds the content
    of the porch node, and `SceneGraph` and `assembleSceneGraph` stay as they are until the view
    wiring.

## Review focus

Inputs the design implies and no worked example pins. Each has a test in the named cycle.

- A clockwise outline with a flight on its south edge keeps the flight at the same plan place
  (cycle 3).
- A flight at the very end of an edge drops its outer flank station and does not put two
  columns in one place (cycle 11).
- A deck at or below grade gives no tread, no apron, and a flight with `riserCount` 0 (cycles
  10, 15).
- A porch whose id is a roof's id, or a roof whose id is a porch's id, is refused (cycle 5).
- Removing porch `p1` keeps the paint keys of porch `p10` and a `roof-plane:p1` key (cycles 4,
  6).
- `NaN` or `Infinity` in a deck drop, a support size, a step position, a plate height, or a
  corner is refused (cycle 3). A plate height of 0 on a porch with no roof is refused too.
- With `wallTie: 'ledger'`, no column stands on the wall line: the sample has four columns, and
  the `east` beam and railing run to (5850, 2400) (cycles 11 to 14). A recessed porch whose only
  open edge meets the house at both ends has columns only between its two wall ends (cycle 11).
- The sample with no roof keeps its six columns and three beams at the porch plate height and has
  no ceiling; with no supports it has no column, pier, or beam, with a roof or without one (cycles
  12, 13, 17).
- A floor decoded with `"roofs": []` is written with no `roofs` key (cycle 2b).

## The sample porch

Cycle 1's RED creates `core/porch/porch-samples-test-support.ts`, and later tests reuse it.

```
Outline, counterclockwise, edge ids named for their sides (the house is to the north):
  south (0, 0) open -> east (6000, 0) open -> north (6000, 2400) attached -> west (0, 2400) open
deckDrop 450
supports: square, columnWidth 150, maximumSpacing 2400, pierHeight 0, pierWidth 300
railing: height 900
steps: id front-steps, edge south, position 3000, width 1200, treadDepth 280
plateHeight 2700 (on the porch from cycle 2a; cycle 1 stored it on the roof)
wallTie absent (column)
roof: pitch 0.25, overhang 300
Context: floor elevation 0, defaultCeilingHeight 2438, gradeElevation -1200 (world)
```

It exports `samplePorch(overrides?: Partial<Porch>): Porch` with id `porch-sample`,
`SAMPLE_PORCH_CONTEXT: PorchContext`, and point-list helpers that compare within
`LENGTH_TOLERANCE_MM` without regard to order.

Worked numbers used below: deck top -450, deck bottom -600, grade -1200, plate 2700. The column
line corners are (150, 150), (5850, 150), (5850, 2250), (150, 2250). The flight runs from x 2400
to 3600, so its flank stations are at x 2250 and 3750. With `wallTie: 'ledger'` the wall ends
are (5850, 2400) on `east` and (150, 2400) on `west`.

## Order

| Pull request | Branch                         | Cycles                        | Depends on     |
| ------------ | ------------------------------ | ----------------------------- | -------------- |
| 1            | `feat/porches-in-the-document` | 1, 2, 2a, 2b, 3 to 9, records | nothing        |
| 2            | `feat/porch-derived-parts`     | 10 to 17, records             | pull request 1 |

The two may be batched into one pull request when both are ready together. Cycles 2a and 2b
carry the rulings of 2026-12-07. They are lettered so that cycles 3 to 17, cited throughout,
keep their numbers.

---

## Pull request 1: porches in the document

### Cycle 1: `Floor.porches` at revision 5, and the factory

Done. Cycle 2a then moves `plateHeight` to the porch and adds `wallTie`.

**Files (RED):** `tests/format/floor-porches-field.test.ts` (new, modeled on
`tests/format/chimney-stacks-field.test.ts`), the reminder case of
`tests/format/schema-drift.test.ts:60-63`, `tests/format/known-keys.test.ts`,
`core/commands/testing/extensions-fixture.ts`, `core/porch/create-porch.test.ts`,
`core/porch/porch-samples-test-support.ts`. **Files (GREEN):** create `core/model/porch.ts`,
`core/porch/create-porch.ts`; modify `core/model/types.ts:193` (after `roofs`),
`core/model/factories.ts:48-56`, `core/format/codec/encode-document.ts:38-42`, `core/index.ts`;
the output of `pnpm schema:generate`: `schema/18/revision-5/vernacular.schema.json`,
`core/model/known-keys.json`, `core/format/generated/*`.

**Interface:**

```ts
// core/model/porch.ts: PorchEdgeKind, PorchEdge, PorchSupports, PorchSteps, PorchRoof, Porch,
// exactly as spec section 4.2. Floor gains: porches?: Porch[]

export interface NewPorchEdge {
  start: Point
  kind?: PorchEdgeKind // default 'open'
  roofEdge?: RoofEdgeKind
  id?: string
}
export interface NewPorchSteps extends Omit<PorchSteps, 'id'> {
  id?: string
}
export interface NewPorchOptions {
  edges: NewPorchEdge[]
  deckDrop: number
  supports?: PorchSupports
  railing?: { height: number }
  steps?: NewPorchSteps[]
  roof?: PorchRoof
  name?: string
  id?: string
}
export function createPorch(options: NewPorchOptions): Porch
```

**RED:**

- A project whose ground floor holds the sample porch, with a `name`, an edge with `roofEdge`,
  and an `extensions` value, survives `encodeDocument` then `decodeDocument` unchanged, and the
  written bytes name `schemaRevision` 5. `CURRENT_SCHEMA_REVISION` is 5.
- An unknown key on a porch survives when a higher revision wrote the document.
- A document with no `porches` decodes with `migratedFrom` undefined and no `porches` key on any
  floor, and encodes again with none.
- A built empty `porches` list and a decoded one are both written as an absent key, and a save
  that removes the last porch of the previous file writes no `porches` key.
- A revision 5 document holding a porch is read by the revision 4 validators in tolerant mode,
  with the porch kept.
- The strict check names a porch that lacks `deckDrop`, and refuses an edge kind `closed` and a
  supports shape `octagonal` with the failure kind `format-rules`.
- The schema at revision 5, with `Floor.porches` and the definitions `Porch`, `PorchEdge`,
  `PorchEdgeKind`, `PorchSupports`, `PorchSteps`, and `PorchRoof` removed and `$id` ignored,
  equals revision 4. `porches` is not required.
- The reminder case expects revision 5 while the version is 18.
- `Porch` joins the types that carry `extensions` in `known-keys.test.ts`. The extensions
  fixture gains `FIXTURE_IDS.mainPorch` (`porch-main`) and `FIXTURE_IDS.sparePorch`
  (`porch-spare`), both probed, both on the ground floor, built with `createPorch`.
- `createPorch`: ids given are kept; ids not given are unique; an edge with no kind is `open`;
  no `steps` gives `[]`; absent `name`, `supports`, `railing`, and `roof` give no key.

**GREEN:** add the types, the field, and the factory; set `CURRENT_SCHEMA_REVISION = 5` and add
`Floor.porches` to its comment; drop an empty `porches` list from each floor in
`stampedForWrite` and say so in its comment; run `pnpm schema:generate` and commit what it
writes. If RED shows a handler that drops `porches` when it rebuilds a floor, that handler joins
the file list; stop and report it first.

**Gate:** `pnpm schema:check` passes, and no file under `schema/18/` other than `revision-5/`
changes.

**Commits:** `test: pin the porches of a floor as schema revision 5` /
`feat: store the porches of a floor as schema revision 5 of version 18` / `refactor: ...`.

### Cycle 2: the porch roof as a roof

Done. `porchRoof` reads `roof.plateHeight` until cycle 2a points it at the porch.

**Files:** create `core/porch/porch-roof.ts`; modify `core/index.ts`. Test:
`core/porch/porch-roof.test.ts`.

```ts
/** The roof body of a porch, or undefined for a porch with no roof (ADR-0259). */
export function porchRoof(porch: Porch): Roof | undefined
```

**RED** asserts, on the sample: id `porch-sample`; edges `south`, `east`, `west` are `eave` and
`north` is `abutting`, each with its porch edge's start; pitch 0.25, overhang 300, rake overhang
300, plate height 2700. `roofEdge: 'gable'` on `east` and `west` gives gables there. A porch
with no `plateHeight` gives a roof with no `plateHeight` key. A porch with no `roof` gives
undefined. `checkedRoof` returns the sample's roof unchanged.

**Commits:** `test: pin the roof body that a porch gives` /
`feat: derive the roof body of a porch` / `refactor: ...`.

### Cycle 2a: the plate height on the porch, and the wall tie

Rulings 2 and 6. The schema stays at revision 5 of version 18, rewritten in place (see Global
constraints). `CURRENT_SCHEMA_REVISION` and the revision comment in `core/model/factories.ts` do
not change.

**Files (RED):** `core/porch/porch-samples-test-support.ts`, `core/porch/porch-roof.test.ts`,
`core/porch/create-porch.test.ts`, `tests/format/floor-porches-field.test.ts`. Checked and left
as they are: `core/commands/testing/extensions-fixture.ts` (its porches have no roof and no plate
height) and `tests/format/known-keys.test.ts` (`Porch` already carries `extensions` there; the new
keys reach `known-keys.json` through the generator). **Files (GREEN):** `core/model/porch.ts`,
`core/porch/create-porch.ts`, `core/porch/porch-roof.ts`, `core/index.ts`; the output of
`pnpm schema:generate`: `schema/18/revision-5/vernacular.schema.json`,
`core/model/known-keys.json`, `core/format/generated/current-schema-validator.js`, and
`core/format/generated/tolerant-schema-validator.js`. No codec source changes: the encoder and
the decoder carry the two fields as data. If `pnpm typecheck` names another file that reads
`roof.plateHeight` of a porch, stop and report it.

**Interface:**

```ts
// core/model/porch.ts
/** How an open edge meets the house: on a column set in from the wall, or on a ledger at it. */
export type PorchWallTie = 'column' | 'ledger'

export interface PorchRoof {
  pitch: number
  overhang: number
}

// Porch gains, after deckDrop:
/** Beam top and roof plate above the host floor's finished floor. Absent: its wall height. */
plateHeight?: number
/** Where an open edge meets an attached edge. Absent means `column`. */
wallTie?: PorchWallTie

// core/porch/create-porch.ts: NewPorchOptions gains
plateHeight?: number
wallTie?: PorchWallTie
```

**RED:**

- `porch-samples-test-support.ts`: `plateHeight` moves from the `roof` option of the sample to
  the porch; the roof keeps its pitch and overhang.
- `porchRoof` of the sample has plate height 2700, read from the porch. A porch with no
  `plateHeight` gives a roof with no `plateHeight` key. A porch with a `plateHeight` and no
  `roof` still gives undefined.
- `createPorch` keeps a given `plateHeight` and `wallTie`; absent ones give no key.
- `STORED_PORCH` of `floor-porches-field.test.ts` gains `wallTie: 'ledger'` and keeps the sample's
  porch `plateHeight`, so the round trip, the unknown-key case, and the tolerant revision 4 case
  cover both fields. The strict check refuses `wallTie: 'bolted'` and a `plateHeight` written
  inside `roof`, each with the failure kind `format-rules`.
- The schema case: `PORCH_DEFINITIONS` gains `PorchWallTie`; `Porch` lists `plateHeight` and
  `wallTie` as properties and requires neither; `PorchRoof` has exactly `pitch` and `overhang`,
  both required. With the porch definitions and `Floor.porches` removed, revision 5 still equals
  revision 4.

**GREEN:** move the field and add the type as above; `createPorch` writes each new key only when
given; `porchRoof` copies `porch.plateHeight` when present; export `PorchWallTie` from
`core/index.ts` beside the other porch types; run `pnpm schema:generate` and commit what it
writes.

**Gate:** `pnpm schema:check` passes, and no file under `schema/18/` other than `revision-5/`
changes.

**Commits:** `test: pin the plate height and the wall tie on the porch itself` /
`feat: move the plate height to the porch and add its wall tie` / `refactor: ...`.

### Cycle 2b: an empty roof list of a floor is written as an absent key

Ruling 4, #1321. No schema change.

**Files (RED):** `tests/format/floor-roofs-field.test.ts`. **Files (GREEN):**
`core/format/codec/encode-document.ts`.

**RED** asserts, as the porch cases of cycle 1 do:

- A built project whose floor holds `roofs: []` is written with no `roofs` key on that floor.
- A decoded document whose floor holds `"roofs": []` encodes again with no `roofs` key (the case
  of #1321).
- A save whose previous file held a roof on a floor, of a project whose floor now holds
  `roofs: []`, writes no `roofs` key.
- A floor that holds both `roofs: []` and `porches: []` is written with neither key; a floor with
  a roof keeps its list.

**GREEN:** the per-floor drop in `stampedForWrite` drops an empty `roofs` list as well as an empty
`porches` list (rename `withoutEmptyPorches` to fit, for example `withoutEmptyFloorLists`); the
comments of `stampedForWrite` and `encodeDocument` name the roof list beside the porch list. The
roof command handlers keep their own drop.

**Commits:** `test: pin an empty roof list of a floor as an absent key` /
`fix: drop an empty roof list from each floor the encoder writes` / `refactor: ...`. Pull request
1 closes #1321 with a closing keyword; check `closingIssuesReferences` after it opens.

### Cycle 3: the rules of a porch

**Files:** create `core/porch/porch-rules.ts` and `core/geometry/convex-loop-rules.ts`; modify
`core/roof/roof-rules.ts` (to use the shared loop rules), `core/index.ts`. Tests:
`core/porch/porch-rules.test.ts`. `core/roof/roof-rules.test.ts` must pass unchanged.

```ts
// core/geometry/convex-loop-rules.ts
export interface LoopEdge {
  id: string
  start: Point
}
export interface WoundLoop<E extends LoopEdge> {
  edges: E[]
  reversed: boolean
}
/** The loop wound counterclockwise. Throws an Error that names the broken rule and the owner. */
export function woundConvexLoop<E extends LoopEdge>(
  edges: readonly E[],
  owner: string,
): WoundLoop<E>

// core/porch/porch-rules.ts
/** The porch wound counterclockwise, flights moved with it. Throws an Error naming the rule. */
export function checkedPorch(porch: Porch): Porch
/** The porch that `checkedPorch` gives, or undefined for a porch that it rejects. */
export function acceptedPorch(porch: Porch): Porch | undefined
```

**RED** asserts:

- The sample is returned unchanged. The sample wound clockwise comes back equal to the sample,
  and its flight, given at position 3000 on a reversed `south` of length 6000, comes back at
  3000; a flight at 1000 on the reversed edge comes back at 5000.
- Each of these throws with the rule in the message: two edges; a corner at `NaN`; two edges
  with one id; an edge of 0.5 mm; a non-convex loop; a loop that goes around twice; no open
  edge; `deckDrop` -1 or `Infinity`; `columnWidth` 0; `maximumSpacing` 0; `pierHeight` -1;
  `pierWidth` 0; `railing.height` 0; a flight on `north` (attached); a flight on an edge id that
  is not in the outline; a flight with width 0 or tread depth 0; a flight at position 500 with
  width 1200 (it starts before the edge); two flights on `south` at 3000 and 3500 with width
  1200; two flights with one id; a porch, edge, or flight id with a colon; a porch plate height
  of 0 or `NaN`, with a roof and with no roof; pitch 0, pitch 5.01, overhang 2001, and
  `roofEdge: 'gable'` on every open edge (no eave); a porch 400 mm deep with piers 300 mm wide
  (the column line loses its side edges); a porch with no roof and a corner at 1,000,001 mm.
- A flight that touches both ends of its edge (position 3000, width 6000) is accepted.
- `acceptedPorch` gives undefined where `checkedPorch` throws.

**GREEN:** move the outline shape, convexity, and winding checks of `roof-rules.ts` into
`woundConvexLoop`, with the owner word in each message, so every roof message stays the same
text. The roof rules of a porch with a roof are checked by `checkedRoof(porchRoof(porch))`. The
plate height rule is a porch rule, checked with a roof or without one.

**Commits:** `test: pin the rules of a porch outline, its supports, and its steps` /
`feat: check a porch against its rules and wind it counterclockwise` / `refactor: ...`.

### Cycle 4: the porch paint keys

**Files:** `core/model/paint.ts`; create `core/paint/porch-paint-keys.ts`; modify
`core/index.ts`. Tests: `core/paint/porch-paint-keys.test.ts` and `core/model/paint.test.ts`.

```ts
// added to the SurfaceRef union
| { kind: 'porch-floor'; porchId: string }
| { kind: 'porch-ceiling'; porchId: string }
| { kind: 'porch-roof'; porchId: string; edgeId?: string }
| { kind: 'porch-part'; porchId: string; part: PorchPart }

export type PorchPart = 'columns' | 'piers' | 'steps' | 'railing' | 'trim'
/** Whether a paint key belongs to a surface of this porch. */
export function isPorchPaintKey(key: string, porchId: string): boolean
```

**RED** asserts: `surfaceKey` gives `porch-floor:p1`, `porch-ceiling:p1`, `porch-roof:p1`,
`porch-roof:p1:south`, and `porch-part:p1:railing`; `isPorchPaintKey` is true for each of those
with `p1` and false for `porch-roof:p10`, `porch-part:p10:trim`, `roof-plane:p1`, and
`chimney:p1`.

**GREEN:** run `pnpm typecheck` across all layers after widening `SurfaceRef`; `surfaceKey` is
the only exhaustive switch on its kind today.

**Commits:** `test: pin the paint keys of a porch` / `feat: address the surfaces of a porch in
the paint map` / `refactor: ...`.

### Cycle 5: `floor/add-porch`

**Files:** create `core/commands/handlers/porch-commands.ts` (names, parameters, creators) and
`core/commands/handlers/porch-command-handlers.ts` (handlers and `registerPorchCommands`);
modify `core/commands/handlers/roof-command-handlers.ts:33-40` (the roof id check also refuses a
porch id), `core/commands/handlers/register-all-project-commands.ts`, `core/index.ts`. Tests:
`core/commands/handlers/add-porch.test.ts`, `core/commands/handlers/porch-commands-test-support.ts`,
`core/commands/handlers/add-roofs.test.ts`, `core/commands/testing/floor-command-samples.ts`.
Cycles 6 to 9 use the same two source files.

```ts
export const ADD_PORCH = 'floor/add-porch'
export interface AddPorchParams {
  floorId: string
  porch: Porch
}
export function addPorch(floorId: string, porch: Porch): Command<AddPorchParams>
export function registerPorchCommands(registry: CommandRegistry<Project>): CommandRegistry<Project>
```

**RED** asserts, through a dispatcher built as `add-roofs.test.ts` builds its own:

- The porch joins `floor.porches` of the named floor after any that are there; a floor with no
  `porches` key gains one. It is stored as `checkedPorch` returns it.
- One undo removes it and leaves the floor with no `porches` key; redo brings it back. The
  description is `Add porch`.
- Each of these throws and leaves the document unchanged: an unknown floor; a porch that breaks
  a rule; a porch id that is already a porch on any floor; a porch id that is a roof id on any
  floor. `addRoofs` with a roof whose id is a porch's id throws too.
- The sample for `ADD_PORCH` in `floor-command-samples.ts` adds a porch with a new id.
- Ruling 8: a porch whose pier top is at or above the bottom of the beam throws and leaves the
  document unchanged. The sample with `pierHeight` 3000 on a floor whose wall height is 2438
  throws `Porch pier top is at or above the bottom of the porch beam`; so does the sample with
  `plateHeight` 600 and `pierHeight` 900. The check uses the porch's `plateHeight`, or the floor
  wall height when it is absent. **GREEN:** the handler reads the floor and compares the pier top
  with the beam bottom; `checkedPorch` cannot, because it never sees the floor.

**Commits:** `test: pin the command that adds a porch to a floor` /
`feat: add a porch to a floor in one command` / `refactor: ...`.

### Cycle 6: `floor/remove-porch` and its paint keys

**Tests:** `core/commands/handlers/remove-porch.test.ts`, `floor-command-samples.ts`,
`core/commands/testing/command-removals.ts`.

```ts
export const REMOVE_PORCH = 'floor/remove-porch'
export interface RemovePorchParams {
  floorId: string
  porchId: string
}
export function removePorch(floorId: string, porchId: string): Command<RemovePorchParams>
```

**RED** asserts: removal takes the porch off the floor and removes its paint keys; a wall-face
key and the keys of porch `p10` stay; one undo restores the porch and its keys together;
removing the last porch removes the `porches` key; removing a porch with no paint leaves
`state.paint` as the same object; an unknown floor or porch throws; the description is
`Remove porch`; `command-removals.ts` names `Porch#porch-spare` for `REMOVE_PORCH`.

**Commits:** `test: pin the removal of a porch and its paint keys` /
`feat: remove a porch and its paint keys in one command` / `refactor: ...`.

### Cycle 7: `floor/set-porch-outline`

**Tests:** `core/commands/handlers/set-porch-outline.test.ts`, `floor-command-samples.ts`.

```ts
export const SET_PORCH_OUTLINE = 'floor/set-porch-outline'
export interface SetPorchOutlineParams {
  floorId: string
  porchId: string
  outline: PorchEdge[]
}
export function setPorchOutline(
  floorId: string,
  porchId: string,
  outline: PorchEdge[],
): Command<SetPorchOutlineParams>
```

**RED** asserts: the outline is replaced and every other field stays; a clockwise outline is
stored counterclockwise with its flight in the same plan place; three commands in a row for one
porch are one undo step back to the first outline; a command for another porch, or another
command in between, starts a new step; an outline that shortens `south` to 2000 while the
flight sits at 3000 throws and changes nothing; an outline that turns `south` into an attached
edge throws; an outline that is not convex throws; a `porch-roof` key of an edge that left the
outline stays. The description is `Set porch outline`.

**Commits:** `test: pin the outline edit of a porch and its coalescing` /
`feat: set the outline of a porch, one undo step for a drag` / `refactor: ...`.

### Cycle 8: `floor/set-porch-parameters`

**Tests:** `core/commands/handlers/set-porch-parameters.test.ts`, `floor-command-samples.ts`.

```ts
export const SET_PORCH_PARAMETERS = 'floor/set-porch-parameters'
export type PorchParameters = Pick<
  Porch,
  'deckDrop' | 'plateHeight' | 'wallTie' | 'supports' | 'railing' | 'roof'
>
export interface SetPorchParametersParams {
  floorId: string
  porchId: string
  parameters: PorchParameters
}
export function setPorchParameters(
  floorId: string,
  porchId: string,
  parameters: PorchParameters,
): Command<SetPorchParametersParams>
```

**RED** asserts: the six values are replaced and the outline, steps, name, and extensions
stay; parameters with no `plateHeight`, `wallTie`, `supports`, `railing`, or `roof` leave a
porch with no such key; a scrub
of five commands for one porch is one undo step; pitch 5.01, a plate height of 0, a negative
deck drop, and a pier width that the porch is too small for throw and change nothing; an unknown floor or porch
throws. Ruling 8: parameters that put a pier top at or above the beam bottom (`pierHeight` 3000
on a floor wall height of 2438, or `plateHeight` lowered to 600 with `pierHeight` 900) throw
`Porch pier top is at or above the bottom of the porch beam` and change nothing; the same check
as cycle 5, with the same plate height rule. The description is `Set porch parameters`.

**Commits:** `test: pin the parameter edit of a porch and its coalescing` /
`feat: set the parameters of a porch, one undo step for a scrub` / `refactor: ...`.

### Cycle 9: `floor/set-porch-steps`

**Tests:** `core/commands/handlers/set-porch-steps.test.ts`, `floor-command-samples.ts`.

```ts
export const SET_PORCH_STEPS = 'floor/set-porch-steps'
export interface SetPorchStepsParams {
  floorId: string
  porchId: string
  steps: PorchSteps[]
}
export function setPorchSteps(
  floorId: string,
  porchId: string,
  steps: PorchSteps[],
): Command<SetPorchStepsParams>
```

**RED** asserts: the list is replaced and nothing else changes; `[]` leaves `steps: []`; five
commands in a row for one porch (a flight dragged along its edge) are one undo step; a flight on
an attached edge, or one that leaves its edge, throws and changes nothing; an unknown floor or
porch throws. The description is `Set porch steps`.

**Commits:** `test: pin the steps edit of a porch` /
`feat: replace the steps of a porch, one undo step for a drag` / `refactor: ...`.

### Records for pull request 1 (one `docs:` commit, no cycle)

Run the `humanizer` skill over the new prose first, then `pnpm knowledge:index`. Check that
ADR-0259 is still free on `main`.

1. Create `docs/knowledge/decisions/ADR-0259-the-porch-core-lands-as-pure-functions-and-its-roof-is-a-roof-body.md`
   with decisions 1 to 13 of this plan and the rulings of 2026-12-07, citing ADR-0245,
   ADR-0254, ADR-0255, and ADR-0256. It also states that it changes the roofs and porches spec
   (item 3), since a spec change needs an ADR.
2. `docs/specs/2026-06-10-vernacular-floor-plan-format.md`: the paragraph at line 128 that lists
   a floor's collections gains `porches[]`, and a Porch entry after the Roof entry (lines
   129-158) gives the fields, with `plateHeight` and `wallTie` on the porch and their absent
   meanings, the rules of decisions 3 to 5 for file authors, and "(schema version 18, revision 5;
   ADR-0245, ADR-0259)". A porch that breaks a rule opens, is kept as it is, and gives no
   geometry. The floor's empty `roofs` list is already written as absent there (line 137), so
   cycle 2b needs no edit.
3. `docs/specs/2026-12-04-roofs-and-porches.md`, each edit pointing to ADR-0259:
   - Section 4.2, the types: `PorchRoof` loses `plateHeight`; `Porch` gains `plateHeight?`
     (absent: the floor's wall height) and `wallTie?: PorchWallTie`, with
     `PorchWallTie = 'column' | 'ledger'` (absent: `column`); the comment on `roof` says the
     supports still stand without it.
   - Section 4.4, the rules: those of decisions 3 and 4, with the plate height rule stated for
     every porch, with a roof or without one.
   - Section 5: names revision 4 to 5 for `Floor.porches`, with the two porch fields.
   - Section 8.1: Columns follow the wall tie, and with `ledger` no column stands at the wall end
     of an open edge that meets an attached edge (decision 6). Columns, piers, and beam come from
     `supports` alone; the beam top is at the porch plate height, and with `ledger` the beam and
     railing run to the wall line. A porch with no supports has no columns, piers, or beam. The
     roof takes the porch plate height. The ceiling derives only with a roof. One sentence each
     for decisions 6, 7, and 11.
   - Section 13: the postwar stoop reads "a deck and steps, no supports and no roof", and the
     section says the presets come with the Porch tool (ruling 3).
   - Section 17: question 8 moves from 17.2 (still open) to 17.1 (rulings): the porch entity
     settles #79 for the beta, and `room.coveredOutdoor` stays reserved (ruling 7). The opening
     paragraph of section 17 names the ruling of 2026-12-07.

Commit: `docs: record the porch model, its rules, and its schema revision`.

---

## Pull request 2: the derived parts

Every function from here takes a porch that `checkedPorch` has passed, except
`derivePorchGeometry`, which checks first.

### Cycle 10: levels, deck, apron, and area

**Files:** create `core/porch/porch-dimensions.ts`, `core/porch/porch-levels.ts`,
`core/porch/porch-deck.ts`; modify `core/index.ts`. Test: `core/porch/porch-deck.test.ts`.

```ts
export interface PorchContext {
  floor: Pick<Floor, 'elevation' | 'defaultCeilingHeight'>
  /** World grade elevation, from `resolveGradeElevation(project.site)`. */
  gradeElevation: number
}
export interface PorchLevels {
  deckTop: number
  deckBottom: number
  grade: number
  plateHeight: number
}
export function porchLevels(porch: Porch, context: PorchContext): PorchLevels
export interface PorchDeck {
  outline: Point[]
  top: number
  bottom: number
}
export interface PorchApron {
  edgeId: string
  from: Point
  to: Point
  top: number
  bottom: number
}
export function porchDeck(porch: Porch, levels: PorchLevels): PorchDeck
export function porchAprons(porch: Porch, levels: PorchLevels): PorchApron[]
/** The plan area of the porch in square millimeters. */
export function porchArea(porch: Porch): number
```

**RED** asserts, on the sample: levels -450, -600, -1200, 2700; the sample with no roof has the
same plate, 2700, because the plate height is the porch's; with no `plateHeight` the plate is
2438; on a floor at elevation 3000 with the same world grade, grade is -4200. The deck
outline is the four corners at top -450 and bottom -600. Aprons stand on `south`, `east`, and
`west` only, from -600 down to -1200. With `deckDrop` 0 and grade -100 the deck bottom -150 is
below grade, so there is no apron. The area is 14,400,000.

**Commits:** `test: pin the deck, apron, and area of a porch` /
`feat: derive the deck, apron, and area of a porch` / `refactor: ...`.

### Cycle 11: the support stations

**Files:** create `core/porch/porch-stations.ts`; modify `core/index.ts`. Tests:
`core/porch/porch-stations.test.ts`.

```ts
/** The stations along one open edge, from its start, on the column line. */
export interface PorchEdgeStations {
  edgeId: string
  stations: Point[]
  /** One entry for each station: whether it is a wall end of a `ledger` tie, with no column. */
  atWall: boolean[]
  /** One entry for each gap between neighboring stations: whether a flight runs through it. */
  flightGaps: boolean[]
}
export function porchEdgeStations(porch: Porch): PorchEdgeStations[]
/** Every column position once, in outline order. Empty with no supports. Never a wall end. */
export function porchColumnPositions(porch: Porch): Point[]
```

**RED** asserts:

- The sample: `south` has stations x 150, 2250, 3750, 5850 at y 150, with `flightGaps`
  `[false, true, false]`; `east` has (5850, 150) and (5850, 2250); `west` has (150, 2250) and
  (150, 150); `north` has none; no station is `atWall`. `porchColumnPositions` gives six points.
  The sample with no roof gives the same.
- `maximumSpacing` 2000 adds (1200, 150), (4800, 150), (5850, 1200), and (150, 1200): ten.
- A flight at position 600 with width 1200 drops its outer flank (x -150 is past the end
  station) and keeps the one at x 1350: `south` has stations x 150, 1350, 3600, 5850 and gaps
  `[true, false, false]`.
- A triangle with three open edges has one station at each corner, and none twice.
- With no supports, `south` has stations (50, 50), (2400, 50), (3600, 50), (5950, 50) and no
  column positions.
- With `wallTie: 'ledger'`: `east` has (5850, 150) and (5850, 2400) with `atWall`
  `[false, true]`; `west` has (150, 2400) and (150, 150) with `[true, false]`; `south` is as in
  the sample; `porchColumnPositions` gives four points, none at y 2400. With `maximumSpacing`
  2000 as well, the 2250 mm gap from (5850, 150) to the wall end takes two bays, a column at
  (5850, 1275). With no supports, `east` ends at the wall end (5950, 2400).
- A recessed porch, 6000 by 2400 with only `south` open and no steps, with `ledger`: `south`
  has wall ends (0, 150) and (6000, 150) and columns at x 2000 and 4000 between them.

**Commits:** `test: pin where the columns of a porch stand` /
`feat: place the support stations of a porch` / `refactor: ...`.

### Cycle 12: columns and piers

**Files:** create `core/porch/porch-supports.ts`; modify `core/index.ts`. Test:
`core/porch/porch-supports.test.ts`.

```ts
export interface PorchColumn {
  position: Point
  shape: PorchSupports['shape']
  width: number
  bottom: number
  top: number
}
export interface PorchPier {
  position: Point
  width: number
  bottom: number
  top: number
}
export function porchColumns(porch: Porch, levels: PorchLevels): PorchColumn[]
export function porchPiers(porch: Porch, levels: PorchLevels): PorchPier[]
```

**RED** asserts, on the sample: six columns, square, width 150, from -450 to 2500 (the beam
bottom); six piers, width 300, from -1200 to -600 (under the deck). With `pierHeight` 900 the
piers run from -1200 to 450 and the columns from 450 to 2500. With no `roof` the same six
columns and six piers stand (an open frame). With no `plateHeight` the columns top out at 2238
(the floor's 2438 less the 200 mm beam). With `wallTie: 'ledger'` there are four columns and
four piers, none on the wall line. With no `supports` there are neither, with a roof or without
one. Ruling 8, the clip: with the floor wall height lowered to 800 and no `plateHeight` (beam
bottom 600) and `pierHeight` 1200 (pier top 750), each pier is clipped to run up to 600 and
no column is derived at any support; the same sample at the wall height 2438 is unclipped: the
piers run from -1200 to 750 and the columns from 750 to 2238 (beam bottom 2438 less 200).
**GREEN:** clip
the pier top to the beam bottom, and leave out a column whose bottom is at or above its top.
This is the derivation only; the commands refuse the same state (cycles 5 and 8).

**Commits:** `test: pin the columns and piers of a porch` /
`feat: derive the columns and piers of a porch` / `refactor: ...`.

### Cycle 13: the beam and the ceiling

**Files:** create `core/porch/porch-beam-ceiling.ts`; modify `core/index.ts`. Test:
`core/porch/porch-beam-ceiling.test.ts`.

```ts
export interface PorchBeam {
  edgeId: string
  from: Point
  to: Point
  width: number
  bottom: number
  top: number
}
export interface PorchCeiling {
  outline: Point[]
  height: number
}
export function porchBeams(porch: Porch, levels: PorchLevels): PorchBeam[]
export function porchCeiling(porch: Porch, levels: PorchLevels): PorchCeiling | undefined
```

**RED** asserts, on the sample: three beams, on `south` from (150, 150) to (5850, 150), on
`east`, and on `west`, each 150 wide, from 2500 to 2700; none on `north`. The ceiling is the
outline at 2700. No `roof` gives the same three beams and no ceiling (an open frame); a roof and
no `supports` gives a ceiling and no beam; neither gives neither. With `wallTie: 'ledger'` the
`east` beam runs from (5850, 150) to the wall end (5850, 2400) and the `west` beam from
(150, 2400) to (150, 150). Ruling 8: with the floor wall height lowered so that every pier is
clipped, the beams stay at the plate height, so the beam still derives where no column does.

**Commits:** `test: pin the beam and ceiling of a porch` /
`feat: derive the beam and ceiling of a porch` / `refactor: ...`.

### Cycle 14: the railing

**Files:** create `core/porch/porch-railing.ts`; modify `core/index.ts`. Test:
`core/porch/porch-railing.test.ts`.

```ts
export interface PorchRailingRun {
  edgeId: string
  from: Point
  to: Point
  deckTop: number
  top: number
  /** Baluster centers, from `from`. */
  balusters: Point[]
}
export function porchRailing(porch: Porch, levels: PorchLevels): PorchRailingRun[]
```

**RED** asserts, on the sample: four runs, two on `south` (x 225 to 2175 and 3825 to 5775) and
one each on `east` and `west`, none across the flight and none on `north`; each has `deckTop`
-450 and `top` 450. The first `south` run, 1950 mm clear, has 14 balusters with 15 equal gaps of
at most 100 mm. With `pierHeight` 900 the runs end at the pier faces: x 300 to 2100 on `south`.
With no `railing` there is no run. With no supports, `south` has two runs from x 50 to 2400 and
3600 to 5950. The sample with no roof has the same four runs. With `wallTie: 'ledger'` the `east`
run goes from (5850, 225) to the wall line at (5850, 2400) and the `west` run from (150, 2400)
to (150, 225); with `ledger` and no supports the `east` run goes from (5950, 50) to (5950, 2400).

**GREEN:** a run ends at the face of the support it meets: the pier width when `pierHeight` is
above 0, else the column width. At a wall end it runs to the wall end itself. The baluster count is
`max(0, ceil((clear - MAXIMUM_BALUSTER_GAP_MM) / (BALUSTER_WIDTH_MM + MAXIMUM_BALUSTER_GAP_MM)))`.

**Commits:** `test: pin the railing runs and balusters of a porch` /
`feat: derive the railing of a porch` / `refactor: ...`.

### Cycle 15: the steps

**Files:** create `core/porch/porch-steps.ts`; modify `core/index.ts`. Test:
`core/porch/porch-steps.test.ts`.

```ts
export interface PorchTread {
  /** Four corners, counterclockwise. */
  corners: Point[]
  top: number
}
export interface PorchFlight {
  stepsId: string
  edgeId: string
  riserCount: number
  riserHeight: number
  /** The bottom of the solid block: the grade. */
  bottom: number
  treads: PorchTread[]
}
export function porchFlights(porch: Porch, levels: PorchLevels): PorchFlight[]
```

**RED** asserts, on the sample: one flight with 4 risers of 187.5 mm and 3 treads; tread 1
spans x 2400 to 3600 and y 0 to -280 with its top at -637.5, tread 2 y -280 to -560 at -825,
tread 3 y -560 to -840 at -1012.5; the bottom is -1200. A rise of exactly 190 gives 1 riser and
no tread. A rise of 191 gives 2 risers of 95.5 and 1 tread. A deck at or below grade gives
`riserCount` 0 and no tread. A flight on the slanted edge of a trapezoid runs out
perpendicular to that edge.

**Commits:** `test: pin the risers and treads of porch steps` /
`feat: derive the steps of a porch from its deck height above grade` / `refactor: ...`.

### Cycle 16: the porch roof geometry and the roof height over a porch

**Files:** `core/roof/roof-surface-height.ts`; modify `core/index.ts`. Tests:
`core/porch/porch-roof-geometry.test.ts`, `core/roof/roof-surface-height.test.ts`.

**RED** asserts: `deriveRoofGeometry(porchRoof(sample), floor)` has the footprint (-300, -300),
(6300, -300), (6300, 2400), (-300, 2400), three faces, and no gable-end wall; with
`roofEdge: 'gable'` on `east` and `west` it has two. `roofSurfaceHeightAt` on a project whose
floor at elevation 0 holds only the sample porch gives 2850 at (3000, 600), and undefined at
(3000, 3000). With no porch `plateHeight` the roof sits on the floor's wall height: 2588 at
(3000, 600). A porch roof and a roof over one point give the higher. A porch with no roof (its
columns and beam still stand), and a porch that breaks a rule, give nothing.

**GREEN:** `roofSurfaceHeightAt` also reads `porchRoof(acceptedPorch(porch))` for each porch of
each floor.

**Commits:** `test: pin the roof height over a porch` /
`feat: count porch roofs in the roof height over a plan point` / `refactor: ...`.

### Cycle 17: one porch, all of its geometry

**Files:** create `core/porch/porch-geometry.ts`; modify `core/index.ts`. Tests:
`core/porch/porch-geometry.test.ts`, `core/porch/porch-geometry-properties.test.ts`.

```ts
export interface PorchGeometry {
  porchId: string
  area: number
  levels: PorchLevels
  deck?: PorchDeck
  aprons: PorchApron[]
  columns: PorchColumn[]
  piers: PorchPier[]
  beams: PorchBeam[]
  ceiling?: PorchCeiling
  railings: PorchRailingRun[]
  flights: PorchFlight[]
  roof?: RoofGeometry
}
/** Checks the porch first; a porch that breaks a rule gives an empty geometry, never an error. */
export function derivePorchGeometry(candidate: Porch, context: PorchContext): PorchGeometry
```

**RED** asserts: on the sample each field equals its own function from cycles 10 to 16; the
sample wound clockwise gives the same geometry; a porch with a colon in its id gives area 0, no
deck, and empty lists. The sample with no roof (an open frame) has the same columns, piers,
beams, and railings, and no ceiling and no roof. The sample with no supports and no roof (a
stoop) has a deck, aprons, railings, and its flight, and no column, pier, beam, ceiling, or roof.
Properties over random rectangles and trapezoids with one attached edge, random supports, a roof
or none, and a random wall tie, seeded: a translation of the porch moves every derived point by
the same amount and changes no height; the column count on an open edge is at least the number
of its ends that are not wall ends (two with `column`), and every gap that no flight runs
through, a gap to a wall end included, is at most `maximumSpacing`; every column lies inside the
deck outline; no column stands on the wall line.

**Commits:** `test: pin the full geometry of one porch and its invariance` /
`feat: derive all of the geometry of one porch` / `refactor: ...`.

### Records for pull request 2

If cycles 10 to 17 changed a decision, update ADR-0259 in one `docs:` commit, after the
`humanizer` pass. Otherwise nothing.

## Views

What the plan view, the 3D view, and the Porch tool lanes take from this core, for the design
lane that runs beside it. None of it is wired here.

- **The node content:** `derivePorchGeometry(porch, { floor, gradeElevation })`. Heights are above
  the host floor; the floor group's elevation places them. The scene graph gains an optional
  `porches` field through the element kind descriptor (#688), keyed by porch id and memoized on
  the porch, the floor, and the site grade.
- **The roof:** `PorchGeometry.roof` is a `RoofGeometry`, so the roof builder and the dashed eave
  of the plan (the eave lines of `roofLines`) serve porches unchanged. A porch roof and the main
  roof can overlap until slice 3 hides one inside the other.
- **Surfaces:** decision 12 maps every piece to its `SurfaceRef`. The resolver fallbacks of
  section 9.1 (a plane without a treatment takes the whole porch roof's) are the views' work.
  Texture frames of section 9.2 (porch floor and ceiling along the first attached edge; steps and
  piers along the face) arrive with #1272 as a core function beside this derivation.
- **The plan:** deck outline, column and pier squares or circles, tread outlines, railing runs,
  and the eave from `PorchGeometry`; the stair-style level cut does not apply (one floor).
- **The tool:** acceptance line 1 needs a pure helper that marks the edges of a drawn rectangle
  that lie on a wall face as `attached`, and a period starting porch (ruling 3). The commands of
  cycles 5 to 9 cover every edit, the plate height and the wall tie included; there is no rename
  command, as there is none for roofs.
- **Notices (section 12.4):** "A porch whose deck is at or below grade while it has steps" reads
  `flight.riserCount === 0`.
- **Selection and editing:** `floor/translate-entities`, `floor/rotate-entities`,
  `floor/delete-entities`, and `floor/paste-entities` do not know porches yet; the descriptor
  lane adds them.
- **Floor area:** a porch is not a room, so it takes no floor area; the inspector shows
  `porchArea`. `room.coveredOutdoor` stays reserved (ruling 7; spec question 8, which the records
  of pull request 1 move to section 17.1).

## Dependencies and risks

- Revision 5 must still be free when cycle 1 lands (see Global constraints).
- `roof-rules.ts` changes in cycle 3. Its tests are the guard; a changed roof message is a
  failure, not a test edit.
- Cycle 16 changes `roofSurfaceHeightAt`, which the chimney stack reads once its pull request 5
  lands. A stack beside a porch then rises above the porch roof too; that is intended.
- Removing a floor leaves the paint keys of its porches, as it leaves those of its walls and
  roofs today. Not fixed here.
- The room purpose `porch` (an enclosed room tagged as a porch) is unrelated and unchanged.
- #79 stays open after these pull requests, because the view wiring waits. They say "Part of
  #79" and use no closing keyword for it. Pull request 1 closes #1321 (cycle 2b).
- Cycle 2a rewrites the revision 5 schema in place. That is safe only while revision 5 is
  unreleased and absent from `main` (see Global constraints).
- Not settled here: a pier top at or above the beam bottom (a tall pier, or a low plate height)
  gives a column of no height. `checkedPorch` cannot refuse it when the plate height is absent,
  because the floor's wall height is not part of the porch. Before cycle 12, ask the owner
  whether the derivation leaves such a column out or a handler that sees the floor refuses the
  porch. Settled by ruling 8: the commands refuse it, and the derivation clips.

## Rulings

The owner ruled on the open decisions of this plan, and on question 8 of the spec, on
2026-12-07. The plan follows each ruling, and ADR-0259 records them.

1. **The paint key of the porch roof trim** (soffit, fascia, a gable-end wall):
   `porch-part:<porchId>:trim`, with the beam and the apron, as recommended. One porch key family,
   which removal already clears; a porch gable end does not take siding apart from the beam.
   Decision 12.
2. **The open edge at the house:** a column where an open edge meets the house and a beam on a
   ledger at the wall are both real details. The porch gains `wallTie: 'column' | 'ledger'`,
   optional, absent meaning `column`. With `column` a column stands half a pier width in from the
   wall line, as spec section 8.1 reads. With `ledger` no station stands at the wall end of an
   open edge that meets an attached edge, and the beam and the railing run to the wall line.
   Decisions 1 and 6; cycles 2a, 11 to 14, and 17.
3. **The porch presets of spec section 13** go with the Porch tool plan, as recommended. No cycle
   here.
4. **#1321 is fixed in this lane:** the encoder stops writing an empty `roofs` list on a floor,
   as it does for `porches`. Decision 8; cycle 2b.
5. **An outline edit that leaves a flight outside its edge is refused,** as recommended. The tool
   sends `set-porch-steps` and `set-porch-outline` in one gesture. Decision 9.
6. **Columns show before a roof exists,** because a user may build the deck, then the columns and
   railing, then the roof in a later sitting. `plateHeight?` moves from `PorchRoof` to `Porch`
   (absent: the host floor's wall height). Columns and the beam derive from `supports` alone and
   rise to the porch plate height; a roof sits on that plate. Supports without a roof give an
   open frame: columns and beam, no ceiling. A porch with no supports has no columns, piers, or
   beam; a stoop is a deck with no supports. The ceiling derives only with a roof. A roof with no
   supports still derives (a door hood on brackets). Decisions 1, 2, 4, and 7; cycles 2a, 3, 8,
   10, 12, 13, 16, and 17.
7. **Spec question 8, porches and area:** the porch entity settles #79 for the beta, and
   `room.coveredOutdoor` stays reserved. The records of pull request 1 move the question to the
   rulings of the spec (section 17.1).
8. **A pier top at or above the beam bottom** (2026-12-07). (a) Porch commands refuse the edit.
   The plate height is the porch's `plateHeight`, or the floor wall height when `plateHeight` is
   absent; the beam bottom is that height less the beam depth. (b) When a later floor edit causes
   it, such as lowering the floor wall height, the derivation clips: the pier runs up to the beam
   bottom and no column is derived at that support. Cycles 5, 8, 12, and 13.
