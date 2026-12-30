# Vernacular Floor Plan Format (VFPF)

Status: draft for review. Normative specification of the on-disk data format for a
Vernacular project. This document formalizes and publishes the format that the design
specification already describes informally in sections 3.3 (project file format), 3.4
(versioning and migrations), and 4 (asset and extension system). It is authoritative
alongside the design specification and is introduced by ADR-0047.

The key words MUST, MUST NOT, SHOULD, SHOULD NOT, and MAY are used as defined in RFC 2119.

## 1. Purpose

Vernacular stores a project as plain data. This specification turns that implicit,
code-resident shape into a documented, versioned, machine-validated standard so that:

- test fixtures and real projects validate against one published contract,
- the format can grow additively to cover future first-party capabilities, and
- third parties can attach their own data through defined seams without forking the format.

The native model stays the source of truth (ADR-0044). This format is that native model,
published. It is not a separate interchange standard, and it does not replace the heavyweight
building-information-modeling interoperability seam (the Industry Foundation Classes and its
JSON serialization), which remains an exporter and importer concern (ADR-0044).

## 2. Packaging tiers

The format defines three nested forms. A reader that accepts one outer form MUST be able to
obtain the `vernacular.json` Document inside it.

### 2.1 Document (`vernacular.json`)

The canonical artifact is a single JSON object, the project entity tree, stored as a file
named `vernacular.json`. It is plain text, git-diffable, hand-editable, and contains no binary
data; every external resource is an asset reference (section 5.6). The Document is the unit of
schema validation and of test fixtures (section 9).

### 2.2 Folder

The working, incremental-write form is a directory:

```
my-project/
  vernacular.json         the Document
  vernacular.format-<N>.json   a second Document, kept beside a newer one (optional)
  assets/
    <contentHash>.<ext>   content-addressed bytes (underlay rasters, later models)
  previews/               generated thumbnails (optional)
  ATTRIBUTIONS.md         generated, required attributions for bundled assets
  README.md               generated summary (optional)
  .house-backups/         migration backups (not part of the format)
  .house-autosave/        recovery snapshots (not part of the format)
```

Only `vernacular.json` is required. `assets/` is required when the Document references any
`scope: "project"` asset. Incremental writes touch only changed files, so autosave never
rewrites large binaries.

A Folder MAY hold second document files beside `vernacular.json`. Their names have the form
`vernacular.format-<N>.json`, where `<N>` is a `schemaVersion` in decimal digits with no leading
zero. The format reserves every name of that form. A second document file is a complete Document
at `schemaVersion` N. A writer creates one only under the writing rule of section 7. It never
stands in for a missing `vernacular.json`: a Folder without `vernacular.json` holds no project. A
person can make a second document file the project's Document by renaming it to `vernacular.json`
(ADR-0214).

### 2.3 Archive (`*.building`)

The shareable, single-file form is a ZIP archive of the Folder, with the extension
`.building` (for example `maple-street.building`). Opening a `.building` archive unpacks it to
a working Folder (or to an origin-private file system where direct file access is limited). The
archive MUST contain the Folder layout at its root and MUST include `ATTRIBUTIONS.md` when it
carries any attribution-bearing asset. An archive carries one Document. A writer does not put a
second document file into an archive, and a reader ignores one.

Vernacular reads an archive as an untrusted file (ADR-0213). Its reader refuses an archive longer
than 512 MiB, one whose entries declare more than 1 GiB in total once inflated, one with more than
10,000 entries, and one whose `vernacular.json` declares more than 64 MiB. It checks these limits
before it inflates anything, and it holds each entry to its declared size while it inflates. It
takes only two kinds of entry: `vernacular.json` at the root, and `assets/` followed by exactly
the 64 lower-case hexadecimal digits of a content hash, with no extension. It ignores every other
entry, so an asset stored under a name with an extension is not read and is reported as missing.
An asset whose bytes do not hash to its name is not accepted, and the Document still opens without
it. An archive that spans more than one disk is refused. An archive in the ZIP64 form is read: a
ZIP64 value is used for a field only where the classic field holds its marker.

### 2.4 Transition note (non-normative)

The current implementation writes `project.json` and exports `.house.zip`. Adopting
`vernacular.json` and `.building` is a clean rename with no compatibility shim. The project is
pre-1.0 (a 0.x series), so a breaking change to the file names is acceptable: the old names are
deprecated and the change is recorded in the release notes, and readers target only
`vernacular.json` and `.building`. This is an implementation-plan concern, not a change to the
format defined here.

## 3. Conformance

A Document is CORE-conformant when, after migration to the reader's current `schemaVersion`
(section 7), it validates against the CORE schema (section 4). Extension data (sections 6.2 and
6.3) MUST NOT cause CORE validation to fail. A processor MUST preserve extension data and
unknown reserved keys it does not understand across a read-modify-write cycle (section 6.4).

Two validation profiles are defined:

- **Core profile** (required): validates the CORE schema only and treats every `extensions`
  payload as an opaque open object.
- **Strict profile** (optional): additionally validates registered vendor namespaces against
  their published schemas (section 6.3).

## 4. The CORE schema

The CORE schema is generated from the TypeScript domain types in `core/model/` (section 8) and
covers exactly the entities Vernacular implements today. It is the small, honest, validated
surface of the format.

### 4.1 Entities

- **Project**: `meta`, `floors[]`, optional `roomRecords[]` (see RoomRecord below), optional
  `finishRegions[]` (see FinishRegion below), optional `chimneys[]` (see Chimney below), and
  optional `openingLight` (`observedAt`, optional `weather`, optional `extensions`), the light the project opens in. `observedAt` is a civil datetime `YYYY-MM-DDThh:mm`. The record is written only when
  the user stores it, and a cleared light removes the key (schema version 17, revision 3;
  ADR-0205).
- **ProjectMeta**: `name`, `units` (`imperial` or `metric`), `period` (a registry id),
  optional `style` (a registry id with an optional vernacular modifier), `schemaVersion`,
  `appVersion`, and `registryVersions` (a map of registry name to the version the project was
  written against). The `period` id `unknown` says that no period is given (ADR-0304).
- **Floor**: `id`, `name`, `elevation`, `defaultCeilingHeight`, optional `periodOverride` and
  `styleOverride`, and the arrays `walls[]`, `openings[]`, `dimensions[]`, `underlays[]`, and
  `furniture[]`, plus an optional `roofs[]`, an optional `porches[]`, and an optional `bays[]`.
- **Roof**: `id`, an `outline`, `pitch`, `overhang`, and `rakeOverhang`, with an optional `name`,
  `plateHeight`, `profile`, and `extensions`. The `outline` is a convex loop of at least three
  edges on the plate line, stored counterclockwise. Each edge has an `id`, a `start` corner in plan
  millimeters (the edge runs to the next edge's start), and a `kind` of `eave`, `gable`, or
  `abutting`. An `eave` edge may also have a `gutter`, a lined trough set into the top of the roof
  along that edge: an object with a `kind`, which is `box`, a `width` and a `depth` in millimeters,
  and a `liner`, which is `copper`, `terne`, `lead`, `epdm`, `roofing-felt`, or `asphalt`. `width`
  runs from the eave line in toward the plate line, and `depth` down from the eave line. A writer
  leaves `gutter` out of an edge that has none. The schema refuses unknown keys in the gutter, any
  other `kind` or `liner`, and a `width` or `depth` of 0 or less (schema version 19, revision 6;
  ADR-0291). `pitch` is rise over run, so 0.5 is a rise of 6 in 12. `overhang` and `rakeOverhang`
  are horizontal distances in millimeters past the eave edges and the gable edges. `plateHeight` is
  in millimeters above the finished floor of the floor that holds the roof (its `elevation`), and a
  missing `plateHeight` means that floor's `defaultCeilingHeight`.
  A writer leaves `roofs` out of a floor with no roof, and the schema refuses unknown keys on a
  roof (schema version 18, revision 3; ADR-0245). The `profile` is the shape of a mansard or a
  gambrel: a `breaks` list, each break with a `height` and a `pitchAbove`. `height` is a level
  line in millimeters above the plate, and `pitchAbove` is the rise over run of the planes above
  it, where 0 gives a level deck. On a roof with a profile, `pitch` is the pitch of the lower
  planes, which rise from each eave edge to the break. A writer leaves `profile` out of a roof
  that has none, and a roof without one has a single plane on each eave edge. The schema refuses
  unknown keys in the profile and in each break, and requires at least one break, a `height`
  above 0, and a `pitchAbove` of 0 or more (schema version 19, revision 2; ADR-0284). Apart from
  those bounds, the schema checks the types and keys of a roof and no more. The commands also
  hold every roof to these rules. The outline has at least three edges and at least one `eave`
  edge, has no edge shorter than 1 mm, and is strictly convex: it goes around once, and no
  corner lies on the line through its two neighbors. Edge ids are unique within the roof, and a
  roof id is unique in the Document, because a roof's paint keys name it by its id alone. No
  roof id or edge id contains a colon, which separates the parts of a paint key. `pitch` is
  above 0 and at most 5. `overhang` and `rakeOverhang` are each from 0 to 2,000 mm.
  `plateHeight`, when present, is above 0. Only an `eave` edge has a `gutter`, whose `width` is at
  most 600 mm and whose `depth` is below 200 mm, the thickness of the eave. A profile holds exactly
  one break, whose `height` is above 0 and whose `pitchAbove` is at least 0 and below `pitch`. Every
  outline corner and every corner of the footprint lies within 1,000,000 mm of the origin on each
  axis, where the footprint is the outline moved out by `overhang` at each eave edge and by
  `rakeOverhang` at
  each gable edge. The outline also gives at least one roof face; an outline too thin to give
  one is refused (ADR-0255). A Document with a roof that breaks one of these rules still opens. The
  application keeps the roof in the Document as it is and writes it back unchanged, but derives
  no geometry and no roof surface height from it. A command that would leave the roof outside
  the rules is refused; the roof can still be removed, or changed by a command whose result
  meets every rule. The roof id rule is the exception, because only the command that adds a
  roof checks it: two roofs that share an id are both used and share their paint keys, a
  command that names the id changes or removes every roof with that id on its floor, and
  removing one removes the paint keys of all. The application reads a clockwise outline as the same loop wound
  counterclockwise, each edge keeping its `id` and `kind`, and a command that changes the roof
  stores that counterclockwise form. An application at revision 5 or lower reads a Document with
  a gutter tolerantly (section 7). It draws the roof without the gutter and keeps the field when
  it saves. It does not know that only an eave has a gutter, so an edit there that turns a
  guttered eave into a gable or an abutting edge leaves the field on that edge. A reader at
  revision 6 reads a gutter on an edge that is not an eave as absent and uses the rest of the
  roof. Like a shared roof id, this broken rule does not cost the roof its geometry. The field
  stays in the Document until a command changes the outline, the edge kinds, the gutters, or the
  parameters of the roof, which removes it.
- **Porch**: `id`, an `outline`, `deckDrop`, and a `steps` list, with an optional `name`,
  `deckMaterial`, `plateHeight`, `wallTie`, `supports`, `railing`, `roof`, and `extensions`. The
  `outline` is a loop of at least three edges, stored counterclockwise, that is convex, or
  right-angled with one or more inside corners and no crossing (schema version 19, revision 3;
  ADR-0281). Revision 3
  changes only the description of this field. Each edge has an `id`, a `start` corner in plan
  millimeters (the edge runs to the next edge's start), and a `kind` of `attached` (along the
  house) or `open` (facing the yard), with an optional `roofEdge` of `eave`, `gable`, or
  `abutting` that overrides the roof edge kind (absent: `abutting` for an attached edge and `eave`
  for an open one). An `open` edge whose roof edge kind is `eave` may also have a `gutter`, with
  the shape and the rules of the `gutter` of a roof edge (schema version 19, revision 13;
  ADR-0307). A writer leaves `gutter` out of an edge that has none. `deckDrop` is how far the deck
  surface sits below the finished floor of the floor that holds the porch. `deckMaterial` is the
  registry id of what the deck is made of, `wood`, `masonry`, or `stone` in the built-in registry of
  porch materials (schema version 19, revision 13; ADR-0302). The schema does not list the ids. A
  missing `deckMaterial` means `wood`, and a reader draws an id that it does not know as wood and
  keeps the id when it saves. An application at revision 12 or lower keeps the material of the deck
  and of each flight and draws them all as wood. `plateHeight` is the height of the beam top and the
  roof plate above that finished floor, and a missing `plateHeight` means that floor's
  `defaultCeilingHeight`. It applies with a roof or without one. `wallTie` is `column` or `ledger`
  and says how an open edge meets an attached edge: on a column set in from the wall, or on a ledger
  at it. A missing `wallTie` means `column`. `supports` has a `shape` of `round` or `square`, a
  `columnWidth`, a
  `maximumSpacing`, a `pierHeight`, and a `pierWidth`. A porch with no `supports` has no columns,
  piers, or beam. `railing` has a `height`, and a porch with no `railing` has none. Each entry of
  `steps` has an `id`, an `edgeId`, a `position` along that edge to the center of the flight, a
  `width`, and a `treadDepth`, with an optional `material`: the registry id of what the flight is
  made of, under the rules of `deckMaterial` (revision 13). It does not follow the deck, so a flight
  with no `material` is wood on a masonry deck too. A flight may also have `cheekWalls`, the low
  walls at both of its sides (schema version 19, revision 13; ADR-0311), with a `top` of `sloped` or
  `level`, a `height`, and a `thickness`. A sloped wall goes down with the treads, and its `height`
  is measured from their front edges. A level wall keeps one height out to the foot, and its `height`
  is measured from the top tread. A reader draws no wall above the deck and none thicker than a
  quarter of the `width`, which includes the walls. A flight with no `cheekWalls` has none. A wood
  flight keeps the ones it stores and draws none, and an application at revision 12 or lower does the
  same for every flight. `roof` has a `pitch` and an `overhang`, and a
  porch with no `roof` is an open deck. `roof` may also have a `profile`, with the shape and the
  rules of the `profile` of a Roof (schema version 19, revision 4; ADR-0290). The roof of a porch
  with a convex `outline` is the one roof body that these fields give. The roof of a porch with
  inside corners is one roof body for each maximal rectangle
  of the `outline`, a rectangle inside it that cannot grow on any side. A rectangle with a side
  that lies along an `attached` edge and an `open` edge is divided where the wall ends, into a part
  along the wall and a part along the open edge, so that no side of a roof body lies along both. A
  body side along `open` edges takes their roof edge kind and the `id` of the first of them, counted
  counterclockwise. The `gutter` of that first edge is the gutter of the whole side, and a `gutter`
  on a later edge of the side is kept but not read. Each body has the porch
  `id` as its roof id, so its rules are the roof rules. A writer leaves `porches` out of a floor
  with no porch, and the schema refuses unknown keys on a porch (schema version 18, revision 5;
  ADR-0245, ADR-0259). The schema checks the types and keys of a porch and no more. The commands
  also hold every porch to these rules. The outline has at least three edges, none shorter than 1
  mm, and no corner on the line through its two neighbors. It is either strictly convex, at any
  angles, or it has inside corners. With inside corners, every corner is a right angle and no two
  edges cross or touch except at the corner they share. The loop may be turned to any angle in
  plan. A porch needs at least one `open` edge. Edge ids and `steps` ids are unique within the
  porch. A porch id is unique among all the porches and roofs of the Document, because the porch
  roof carries it. No porch id, edge id, or `steps` id contains a colon. Every number is finite.
  `deckDrop` is 0 or more. In `supports`, `columnWidth`, `maximumSpacing`, and `pierWidth` are
  above 0, and `pierHeight` is 0 or more. `plateHeight` and `railing.height`, when present, are
  above 0. A flight's `width` and `treadDepth` are above 0, and a flight stands on an `open` edge
  and lies within it. In `cheekWalls`, `height` is 0 or more and `thickness` is above 0, on a flight
  of any material. Two flights on one edge do not overlap. Each roof body of the porch must
  meet the roof rules, and `open` edges that lie along one side of a roof body must have the same
  roof edge kind. A command that adds a porch or sets its parameters also refuses a pier top at or
  above the bottom of the beam. When `supports` is present, the outline moved inward by half of
  `pierWidth` keeps every edge at least `pierWidth` long and does not cross or touch itself. With a
  `roof`, every edge of an outline with inside corners has a roof body along its whole length. A
  Document with a porch that breaks one
  of these rules still opens. The application keeps the porch in the Document as it is and writes
  it back unchanged, but derives no geometry from it. A command that would leave the porch outside
  the rules is refused. The porch id rule is the exception, because only the command that adds a
  porch or a roof checks it. The application reads a clockwise outline as the same loop wound
  counterclockwise, each edge keeping its `id` and `kind` and each flight keeping its place in
  plan, and a command that changes the porch stores that counterclockwise form. A gutter on an
  `attached` edge, or on an edge whose roof edge kind is not `eave`, is read as absent and does not
  cost the porch its geometry. The field stays in the Document until a command changes the outline,
  the roof form, or the gutters of the porch, which removes it. A porch with no `roof` keeps the
  gutters of its open eaves and shows none. An application at revision 12 or lower reads a Document
  with a gutter on a porch edge tolerantly (section 7). It draws the porch without the gutter and
  keeps the field when it saves.
- **Bay**: a bay window on one wall of its floor. It has `id`, `type` (a bay type registry id),
  `hostWallId`, `position` (millimeters from the start of the host wall to the middle of the bay),
  `side` (`positive` is the left of the wall from its start to its end), `width`, and `depth`.
  `width` is the distance between the two points where the bay meets the centerline of the host
  wall, and `depth` is the distance from that centerline to the centerline of the front. The
  optional fields are `endDepth`, `sideAngle`, `endSideAngle`, `segments`, `support`, `headHeight`,
  `wallThickness`, `glazing`, `facets`, and `extensions`. `endDepth` is the depth of a canted or box
  bay at the side nearer the end of the wall, and `depth` is then its depth at the other side. The
  front runs between the two, at an angle to the wall when they differ. A missing `endDepth` means
  that both sides have `depth`, and a bow ignores the field (schema version 19, revision 13;
  ADR-0300). A reader at revision 12 or below draws the front parallel to the wall at `depth`.
  `sideAngle` is the angle in degrees
  between a side of a canted bay and the host wall, and `endSideAngle` replaces it for the side
  nearer the end of the wall. `segments` is the facet count of a bow. `support` is `bracket` for an
  oriel. A missing `headHeight` means that the bay is open to the ceiling, and a missing
  `wallThickness` means the thickness of the host wall, with its construction profile. `glazing` is
  the default window of the bay, with a `type`, a `height`, a `sillHeight`, and a `jamb`, the least
  solid wall at each end of a facet. `facets` has one entry for each facet, counted from the end
  nearer the start of the host wall. An entry has an optional `window` and optional `extensions`,
  and an entry with no `window` is a blank facet. A `window` has a `type` (a window of the
  `ElementTypeRegistry`), a `height`, and a `sillHeight`, with an optional `width`, `offset`, and
  `extensions`. A window with no `width` fills its facet less the jamb at each end. `offset` is the
  distance from the middle of the clear span between the posts of the facet to the middle of the
  window, positive toward the end of the host wall, and a window with no `offset` is centered in that
  span. A post is the solid wall kept at an end of a facet. In a canted or box bay both posts of a
  facet are the `jamb`, so the middle of the span is the middle of the facet. A bow ignores `jamb`
  and sizes its posts by rule (ADR-0280), so where the two posts of a facet differ, the middle of the
  span is not the middle of the facet. A reader treats a missing entry of `facets` as a blank facet, and keeps an entry beyond
  the facet count without using it. A reader that does not know the `type` lays the bay out as a
  canted bay from its stored numbers, or leaves the host wall whole and keeps the bay when there is
  no `sideAngle`. The Document holds no facet walls and no window openings for a bay: a reader
  derives them. A writer leaves `bays` out of a floor with no bay (schema version 19, revision 5;
  ADR-0280). The schema checks the types and keys of a bay and no more. The commands hold these
  rules. A bay id is unique among the bays of the Document. The bay is at least 600 mm wide and 150
  mm deep at each side, and both its ends lie at least the stored `thickness` of the host wall from the ends of
  that wall. Each angle of a canted bay is from 15 to 89 degrees, and the front of a canted or box bay
  is at least 300 mm long. That front stands within 30 degrees of the line of the wall, and each side
  turns at least 15 degrees where it meets the front. On its wall, the bay overlaps no opening and no other bay, and no other wall meets the host
  wall inside it. A facet window that a command sets leaves the jamb free at both ends of its facet.
  A Document that breaks one of these rules still opens and keeps the bay.
- **Wall**: `id`, `start`, `end`, `thickness`. A wall centerline is a straight segment in
  this version (section 6.1 reserves the path generalization).
- **Opening**: `id`, `type` (an `ElementTypeRegistry` id), `hostWallId`, `position` along the
  host wall, `width`, `height`, `sillHeight`, and `orientation` (hinge end and facing). An
  optional `entrance` (`true` only) marks the main entrance. The schema accepts it on any opening; the commands keep it on one door, and a mark on a window is ignored (schema version 17, revision 2; ADR-0204). An opening is typed at the element level;
  new opening kinds are registry additions, not schema changes. An optional `projection` is the
  distance in millimeters that a window stands out from the outer face of its host wall. A missing
  `projection` means the default of the type, and a type that does not project ignores the field.
  The commands keep it at zero or more (schema version 19, revision 5; ADR-0280). An optional `sill`
  and an optional `lintel` say what lies under the opening and over it. Each is an object with a
  `kind` of `none` or `stone`. A `stone` may hold three lengths in millimeters: its `height`, its
  `projection` from the face of the wall, and its `extension` past each jamb. `height` and
  `projection` are above 0, and `extension` is 0 or more. A length that is absent comes from the
  registry of sills and lintels. A missing `sill` or `lintel` follows the cladding of the wall: brick
  and stone claddings give stone, other finishes give nothing, and a door gets no sill. An opening
  with a curved head draws no lintel, stored or not (schema version 19, revision 8; ADR-0310). A
  reader at revision 7 or below keeps both fields and draws neither.
- **Underlay**: `id`, `image` (an asset reference), source `width` and `height` in pixels,
  `placement` (`offset`, `millimetersPerPixel`, `rotation`), `opacity`, `visible`.
- **Dimension**: `id`, `start`, `end`, `offset`.
- **FurnitureInstance**: `id`, `assetRef` (an asset reference), `position`, `rotation` in degrees,
  `elevationZ` (millimeters above the piece's floor), `footprint` (`width`, `depth`), and `height`,
  with an optional `name` and an optional `fit`. `fit` is `contain` or `stretch`. A missing `fit`
  means `contain`: the model keeps its proportions and fits inside the footprint and the height.
  `stretch` scales the model's width, depth, and height separately to fill them. A writer stores
  the key only for `stretch` (schema version 18, revision 1; ADR-0251).
- **Chimney**: a masonry stack that crosses floors, so it sits in `Project.chimneys` at the root
  of the Project and not on a floor. It has `id`, `position` (the plan center in millimeters),
  `width` (millimeters along the stack's local x axis), `depth` (millimeters along its local y
  axis), `rotation` (radians about `position`), `baseFloorId` (the `id` of the floor the stack
  starts on), and `heightAboveRoof` (millimeters from the roof to the top of the cap), with an
  optional `extensions`. A writer leaves `chimneys` out when there are no stacks: removing the
  last stack removes the key, and the encoder drops an empty list that a document arrives with.
  The format stores no top height and no list of crossed floors. A reader derives both: the
  stack stands from the base floor's finished floor, or from grade when grade is lower and the
  base floor is the lowest floor, or when only basements lie under the base floor and the stack is at
  least in part outside the house (ADR-0329). It rises through each floor above, and ends
  `heightAboveRoof` above the roof over it. With no roof over the stack, the top is `heightAboveRoof` above the
  largest `elevation + defaultCeilingHeight` of any floor. A top at or below the bottom equals
  the bottom. The schema checks the types and keys of a
  stack and no more. The commands hold these rules. `baseFloorId` names a floor of the Document,
  `width` and `depth` are above 0, `heightAboveRoof` is not negative, and every number is
  finite. A floor that a stack stands on cannot be removed while the stack exists: the command
  fails with "Cannot remove this floor: a chimney stack stands on it. Move the stack to another
  floor or remove the stack first." and changes nothing. A surface
  finish for a stack is a `paint` entry under the key `chimney:<id>`. Schema version 18,
  revision 4. A reader at revision 3 or below reads a revision 4 file tolerantly and keeps the
  array (ADR-0245, ADR-0254).
- **RoomRecord**: the user's data for one room, stored apart from the room. It has an `id` that
  never changes, an optional `floorId`, a `boundary` of the wall faces that bounded the room when
  the record was last bound (each a `wallId` and an optional `side`, `positive` or `negative`), and
  an optional `anchor`, a point inside the room in plan millimeters. It holds the optional fields
  `name`, `customPolygon`, `purpose` (a registry id), `subPurpose`, `periodOverride`,
  `styleOverride`, `ceilingHeight`, and `extensions`. A record can hold none of them, and a reader
  keeps such a record: a `paint` entry can name it, or it can hold a merged room that another record
  would otherwise take (ADR-0298). A reader binds each record to a derived room
  by its faces first and its anchor second, and a record that binds no room is kept (ADR-0203).
  A face with no `side` matches either face of its wall when a reader scores faces. A record
  whose faces all lack a `side` and that has no `anchor` is the exception: it binds only to the
  room whose set of wall ids equals the record's set of wall ids exactly. A room's wall ids
  include the walls of dead-end stubs, so a writer counts those ids too. Any other record binds
  by the share of its faces that the room bears, and an anchor decides first. Schema version 19, revision 0. Version 19
  removes the `roomOverrides` map of version 18, which was keyed by the sorted ids of a room's
  bounding walls. The migration turns each entry into a record whose `id` is the old key and whose
  `boundary` is the key's walls with no side, and it keeps every field. A migrated record has no anchor and no side on any face, so it takes the exact wall-set rule above, as the version 18 key did, until the first wall edit on its floor writes its sides and anchor.
  An empty `name`, or one of spaces only, is no name. A writer leaves it out, and a record that holds
  such a name and no other field binds after every other record (ADR-0319).
- **FinishRegion**: a part of the walls or the ceiling of one room, or of the outside of one story,
  with a finish of its own. It has an `id`, an optional `name`, a `scope`, a list of `parts`, and
  optional `extensions`. The `scope` is `room` with a `roomRecordId`, or `story-exterior` with a
  `floorId`. Its finish is the `paint` entry under the key `finish-region:<id>`, and a region with no
  entry draws nothing. A region later in the list lies over an earlier one, and every region lies over
  the finishes of its walls, its room, and its story.
  - A part has one of five kinds. `band` is a range of heights, `bottom` to `top`, along a `run` of
    wall faces. `outline` is a polygon of `corners` on one `side` of one wall. `ceiling-band` is the
    strip of ceiling within `depthMm` of a `run`. `ceiling-side` is the part of the ceiling to the
    left of its `lines`, each seen from its first point toward its second. With several lines it is
    the part to the left of all of them. `ceiling-outline` is a
    polygon of `corners` on the ceiling. Ceiling parts have a meaning in a room scope only.
  - A `run` is `all`, every face of the scope with an optional list `except`, or `faces`, a list of
    `spans`. A wall face is a `wallId` and a `side`, `left` or `right`. A span has an optional `from`
    and `to`, and an absent one is the end of the face.
  - Every distance is in millimeters from an anchor, and no part stores a point of the plan. A
    distance along a face has `from` (`start`, `end`, or `center`) and `mm`. A height has `from`
    (`bottom`, `top`, or `center`) and `mm`. From the center `mm` can be below 0. A point of a
    ceiling is a distance along a face and an optional `inMm`, the distance from that wall into the
    room.
  - Along a face, `start` and `end` are the two ends of the visible extent of that wall side in the
    scope, at the mitered corners of the wall and not at the junctions, taken in the direction in
    which the wall is stored. From `start`, `mm` counts toward the end. From `end`, it counts back
    toward the start. From `center`, a value above 0 is toward the end.
  - For a height, `bottom` counts up and `top` counts down, and from `center` a value above 0 is up.
    In a room the bottom is the finished floor and the top is the lower of the ceiling and the top
    of the walls. Outdoors the bottom is the floor level of the story and the top is the top of its
    walls before a roof cuts them.
  - A reader keeps a region whose room record or floor is missing, and draws nothing for it. It
    keeps a span or a part that names a missing wall, skips it, and draws the rest: the other spans
    of the part and the other parts of the region. An `except` that names a missing wall has no
    effect. Schema version 19, revision 10. A reader at revision 9 or below keeps the list and the
    paint entries and shows the finishes under the regions. A part of a kind that a reader does not
    know fails the check at every revision, as with every tagged union of the format (ADR-0326).
- **SurfaceTreatment**: an entry of the optional `paint` map, keyed by surface key. It has one of
  three kinds. `solid` has `color` and `finishId`. `pattern` has `patternId`, `scale`, `colors`,
  and, for a brick bond, an optional `brick`. `scale` is the motif unit size in millimeters: the
  plank width, the tile size, the shingle, slate, or clapboard exposure, the seam spacing, the
  parquet block size, the batten spacing, or the stone or brick course height, whichever the pattern
  names as its unit (ADR-0270). On the covering of an interior wall it is the repeat of a paper, the
  bead spacing, the board width, or the tile height (ADR-0314). A reader scales any pattern by it,
  except a brick bond, which is described below. This wording is from schema version 19, revision 1.
  Revision 9 adds the cladding units, revision 11 the brick course, and revision 12 the units of the
  interior wall coverings. Revisions 1, 9, and 12 change only descriptions and add no field.
  `tiled-image` has `texture` (an asset reference to a pack texture), `rotation` in degrees, and
  `tint` (the color a surface shows while no image is drawn), and no other keys. The tile size comes
  from the pack manifest, and the document stores none. The `tiled-image` kind is schema version 18,
  revision 2 (ADR-0250). A reader at revision 1 or below reads a revision 2
  file tolerantly, but a `tiled-image` entry matches none of the kinds it knows, so the file fails
  the check and is refused, with the stored file left as it is. The repairs of ADR-0190 do not
  apply to a Document from a higher revision. The finish of a whole story is stored under
  `floor:<floorId>`, `ceiling:<floorId>`, and `story-walls:<floorId>`, the last for the walls of all
  its rooms. One room's own finish is stored under `room-floor:<roomRecordId>`,
  `room-ceiling:<roomRecordId>`, and `room-walls:<roomRecordId>`, where the record id is the whole
  rest of the key, colons included. For that room, the room entry replaces the entry of its story. A
  reader keeps an entry whose room record or story is missing and otherwise ignores it. The room
  keys for a floor and a ceiling are schema version 19, revision 7, which changes only the
  description of `paint` and adds no field (ADR-0298). A reader at revision 6 or below keeps the
  room entries and shows the finish of the story.

  The side of a wall can also have a finish of its own, under `wall-face:<wallId>:<side>`, where
  `<side>` is `left` or `right`. Where a side faces a room, it draws the first of these that has an
  entry: the whole side, the walls of that room, then the walls of the story. With none of the three,
  it draws the neutral look. One side can run past several rooms. Its own entry then shows in all of
  them, and without one it draws the walls of each room along that room. The two keys for walls,
  `room-walls` and `story-walls`, are schema version 19, revision 12, which changes only the
  descriptions of `paint` and of the surface treatment and adds no field (ADR-0314). A reader at
  revision 11 or below keeps both entries and draws the whole side or the neutral look.

  A brick bond is laid in bricks of a stored size. `brick` has a `length`, a `width`, and a `joint`,
  all three required and all above 0, in millimeters. `length` and `width` are measured on the brick
  itself, without mortar. `width` is its depth into the wall, which is the length that a header shows
  on the face, and `joint` is the thickness of the mortar. In a bond `scale` is the height of one
  course, a brick with its joint, and a reader does not scale the lengths of `brick` by it. The
  height of the brick alone is not stored. The commands refuse a `joint` that is not thinner than a
  course and shorter than a brick. A bond with no `brick` is laid in the modular brick of the United
  States, 193.7 mm long and 92.1 mm wide with a joint of 9.5 mm, at the course height that `scale`
  gives. A `brick` on any other pattern has no meaning, and a reader ignores it. The format does not
  store the name of a brick size. `brick` is schema version 19, revision 11 (ADR-0296). A reader at
  revision 10 or below keeps the field, knows no brick bond, and draws the first color.

  A cladding is a treatment for the outdoor faces of a wall (ADR-0296). The cladding of one side
  of one wall is stored under `wall-face:<wallId>:<side>:exterior`, where `<side>` is `left` or
  `right`. The cladding of a whole story is stored under `story-exterior:<floorId>`. An outdoor
  face draws the first of these that has an entry: its own wall's cladding for that side, the
  cladding of its story, then the entry for the whole side, `wall-face:<wallId>:<side>`. With none
  of the three, it draws the neutral look. A face toward a room draws no cladding.

  The outside of a gable wall has its own entry, `gable-wall:<roofId>:<edgeId>:outside`, and draws
  it first. Without one, it draws the cladding of the wall under it, on the side that faces
  outdoors, then the cladding of the story, then the whole side of that wall. A gable wall with no
  wall under it draws only its own entry or the story cladding.

  A reader keeps a cladding entry whose wall or story is missing and otherwise ignores it. The two
  cladding keys are schema version 19, revision 9, which changes only the descriptions of `paint` and
  of the surface treatment and adds no field. A reader at revision 8 or below keeps the cladding entries and draws the
  whole side.

### 4.2 Normative invariants

- **Geometry is millimeters.** Every coordinate and length is an integer or real number of
  millimeters. A `Point` is `{ x, y }` with x increasing rightward and y increasing upward.
- **Rooms are derived, not stored.** A Document never contains room polygons. Rooms are
  computed from wall topology by the reader; only user metadata for a room persists, in a
  record of `roomRecords` that names the room by its wall faces and a point. A `customPolygon` supplies a boundary where wall topology cannot infer a room.
- **Openings are wall-hosted.** An opening's geometry derives from its host wall, its position
  along that wall, and its orientation. An opening MUST reference an existing wall id on the
  same floor.
- **Bays are wall-hosted.** The `hostWallId` of a bay MUST reference an existing wall id on the
  same floor, and `facets`, when present, has one entry for each facet of the bay.
- **Identifiers are opaque within the Document.** `id` values are unique within their floor
  (walls, openings, dimensions, underlays), a roof `id` and a bay `id` are unique in the whole Document
  (section 4.1), and all are referenced by id (for example
  `Opening.hostWallId`). Registry ids (`period`, `style`, `type`, `purpose`) are validated as
  well-formed strings only; their meaning is resolved against registries (section 5).
- **Finish region ids are unique.** A finish region `id` is unique in the whole Document, because
  its finish is stored under `finish-region:<regionId>`. A writer MUST NOT repeat one. A reader
  that meets a repeat keeps the id for the first region in `finishRegions` and gives each later one
  a new `id` that no other region and no region key in `paint` uses. The later region keeps its
  place in the list and gets the finish stored under the repeated `id` (ADR-0326). A reader does
  this before it applies the rule for floor ids below.
- **Floor ids are unique.** A floor `id` is unique in the whole Document, because a reader finds a
  floor by its id alone. A writer MUST NOT repeat one. A reader that meets a repeat keeps the id
  for the first floor in `floors`, gives each later floor an id that nothing in the Document uses,
  keeps all of its content, and tells the user (ADR-0190). The rest of the Document that names the
  repeated id goes to these floors:
  - A room record goes to each floor that has the most of the walls in its `boundary`, and to each
    other floor that has at least one of them and a room that the record names. If no floor has any
    of these walls, the record goes to each floor where it names a room, or else to the first floor.
    The first floor that the record goes to keeps the record `id`. Each other one gets a copy with a
    new record `id` that no other record, no finish region, and no room key in `paint` uses. The
    finishes under `room-floor:<roomRecordId>`, `room-ceiling:<roomRecordId>`, and
    `room-walls:<roomRecordId>` stay with the record that keeps its `id`, and each copy gets them
    under its new `id` (ADR-0298).
  - The finishes under the `paint` keys `floor:<floorId>`, `ceiling:<floorId>`,
    `story-walls:<floorId>` (ADR-0314), and `story-exterior:<floorId>` (the cladding of a story,
    ADR-0296) are copied to each later floor.
  - A finish region (ADR-0326) with the scope `story-exterior` is copied to each later floor. One
    with the scope `room` is copied for each copy of its room record. A copy stands right after its
    original in `finishRegions` and gets a new region `id`, with the finish of the original under
    `finish-region:<regionId>`. No other region and no region key in `paint` uses the new `id`.
  - A stair and a chimney stack stay with the first floor, at both ends of the stair if both name
    the repeated id. The Document holds one of each, so no copy is made.

## 5. Identifiers, registries, and assets

- **Registry references.** Period, style, room purpose, and element type are opaque ids into
  the corresponding registry. The CORE schema validates their string shape, not their
  membership. `registryVersions` records the version each registry was written against so a
  reader knows which vocabularies a Document needs. Registry-level migrations reconcile renamed
  or deprecated ids on open.
- **Asset references are content-addressed.** Every external resource (an underlay raster
  today; furniture and models later) is an `AssetReference` of `{ scope, contentHash }`, where
  scope is `pack:<id>@<version>`, `user`, or `project`. The serialized string form is
  `<scope>#<contentHash>`. Project-scoped bytes live in the Folder's `assets/` directory under
  their content hash.
- **Attribution travels with assets.** Every attribution-bearing asset carries its license and
  attribution; the Archive form regenerates `ATTRIBUTIONS.md` from those records. A bundle that
  cannot satisfy an asset's license terms MUST surface the conflict rather than silently ship.

## 6. Extensibility

The format grows along three layered seams. None of the three requires a CORE schema change to
add a value, and each is independently versioned.

### 6.1 Registry-typed elements (data-driven)

New building-element kinds (opening shapes, trim profiles, eras, styles, room purposes, and
later wall features, ceiling features, and stair components) are registry entries referenced by
opaque id from the Document. A community member contributes them as a versioned registry or
asset pack (design specification section 4.6), published as a release and installed by URL with
consent. The Document records `registryVersions` and, in a future version, the packs it
requires. Most near-term growth (period window and door shapes, wall construction profiles)
lands here without touching the schema.

### 6.2 Reserved first-party namespaces

The format reserves names for first-party entities the design specification anticipates
(section 3.1 entity tree) but that are not yet implemented, and for the modeling concepts the
floor-plan test corpus surfaced as gaps. A reserved name is owned by the format, documented as
reserved and not yet defined, and becomes part of the CORE schema additively in a later
schema revision (section 7). Reserving the names now keeps the path additive and prevents a third party from
colonizing a name the project intends to define. The reserved-namespace registry is section 6.5.

### 6.3 Third-party vendor extensions

Any object in the entity tree (the project, a floor, a wall, an opening, a room record, and so
on) MAY carry an `extensions` member: a JSON object whose keys are reverse-DNS-namespaced
identifiers and whose values are arbitrary JSON owned by that namespace. Example:

```json
"extensions": {
  "com.example.solar": { "panelKilowatts": 6.4 },
  "org.example.survey": { "instrument": "total-station" }
}
```

The Core profile validates `extensions` as an open object: any namespaced payload is allowed.
A vendor MAY publish a JSON Schema for its namespace and register it (section 6.5); the Strict
profile then validates that namespace's payloads against the published schema. Reverse-DNS keys
are collision-safe without a central registry and map cleanly to JSON Schema `patternProperties`.

### 6.4 Forward compatibility (preservation rule)

A processor MUST preserve, byte-for-value, any `extensions` payload and any reserved key it does
not understand, across a read-modify-write cycle. A reader MUST NOT drop data it cannot
interpret. This makes third-party data and forward-version data safe to carry through editing
and saving.

### 6.5 Reserved-namespace registry

The following names are reserved. Status is one of reserved (named, not yet defined), draft
(shape proposed), or core (defined in the current CORE schema). Each row links the concept to
the design-specification section, ADR, or floor-plan corpus gap that motivates it.

| Reserved name           | Status   | Motivated by                                                     |
| ----------------------- | -------- | ---------------------------------------------------------------- |
| `site`                  | reserved | design spec 3.1; corpus gap `site-and-landscape-plan`            |
| `floor.trim`            | reserved | design spec 3.1, ADR-0034 (path-based trim)                      |
| `floor.wallFeatures`    | reserved | design spec 3.1, ADR-0034                                        |
| `floor.ceilingFeatures` | reserved | design spec 3.1                                                  |
| `floor.floorFeatures`   | reserved | design spec 3.1                                                  |
| `floor.furniture`       | core     | design spec 3.1 (assets and furniture track), ADR-0092, ADR-0251 |
| `stairs`                | reserved | design spec 3.1, 3.2 (top-level, spans floors)                   |
| `palettes`              | reserved | design spec 3.1 (paint and metadata track)                       |
| `assetIndex`            | reserved | design spec 3.1, 4.8 (license and provenance)                    |
| `building`              | reserved | corpus gap `multi-building-properties` (multiple structures)     |
| `wall.curve`            | reserved | ADR-0034 (curved walls), corpus gap `curved-and-nonlinear-walls` |
| `wall.heightProfile`    | reserved | ADR-0034 (variable and sloped wall heights)                      |
| `room.coveredOutdoor`   | reserved | corpus gap `covered-outdoor-rooms`                               |
| `room.holes`            | reserved | corpus gap `courtyard-and-atrium-spaces`                         |
| `accessibility`         | reserved | corpus gap `accessibility-clearances-and-turning-spaces`         |
| `room.schedule`         | reserved | corpus gap `room-schedule-and-legend`                            |
| `annotations`           | reserved | corpus gap `plan-annotations-north-arrow-scale-bar`              |
| `verticalCirculation`   | reserved | corpus gap `vertical-circulation-beyond-stairs`                  |
| `level.partial`         | reserved | corpus gap `split-level-and-mezzanine`                           |

This table is normative for name ownership and informative for shape. A reserved name is
promoted to core only by a `schemaRevision` or `schemaVersion` increment (section 7) and an
accompanying ADR.

## 7. Versioning, migration, and compatibility

- **Three independent version surfaces.** `schemaVersion` is the format version and drives the
  schema-migration chain. `appVersion` records the application that last wrote the file, and every
  save, recovery copy, and export writes it. `registryVersions` records vocabulary versions. They
  move independently.
- **Registry versions.** A write records the current version of each registry that has a migration
  step and never lowers a stored one. A registry that the file does not name is at version 0, and
  its migrations start from there. No registry has a migration step yet, so the map is empty
  (ADR-0325).
- **Version and revision.** `schemaVersion` counts breaking changes. `schemaRevision` is an
  OPTIONAL non-negative integer beside it in `ProjectMeta` that counts additive changes to the
  CORE schema within one `schemaVersion` (ADR-0178). A Document without `schemaRevision` is at
  revision 0. The revision returns to 0 when `schemaVersion` increments.
- **Additive changes increment the revision.** A new optional field is additive, and so is the
  promotion of a reserved name to a defined optional field. Each increments `schemaRevision` and
  needs no migration step. Reserving a name, or adding a registry type, changes no schema, so
  the revision stays. A reworded description of an existing field also increments the revision,
  because a committed schema file never changes once published. It needs no migration step either.
  Removing
  or renaming a field, or changing a field's meaning, requires a new `schemaVersion` and a
  migration step in the chain (`core/migrations/schema/`), layered with per-registry migrations
  (`core/migrations/registries/`). Migration runs in memory, so a failed migration leaves the
  stored file as it was. After a decode that migrated and succeeded, and before the Document
  reaches the caller, the application copies the stored bytes to `.house-backups/` (ADR-0182,
  ADR-0190). A backup is never replaced by different bytes, and it lasts until its project is
  deleted.
- **Published schemas are immutable.** A schema is fixed once it is released. The schema for
  a revision above 0 is published at `schema/<version>/revision-<revision>/vernacular.schema.json`,
  with the `$id`
  `https://drmrd.github.io/vernacular/schema/<version>/revision-<revision>/vernacular.schema.json`.
  Each existing `schema/<version>/vernacular.schema.json` and its `$id` is revision 0 of that
  version and does not change (ADR-0178). If the generated schema differs from the latest
  committed one and neither `schemaVersion` nor `schemaRevision` has incremented, the drift
  check fails (section 8).
- **Reading rules.** A reader at version N and revision R opening a Document at version M and
  revision Q does one of four things.
  - M < N: it migrates the Document up the chain.
  - M = N and Q ≤ R: it validates the Document with no tolerance for unknown fields. A field the
    schema does not define, outside `extensions`, is a validation error. A Document with a
    validation error is refused: the reader does not open it, and the stored file stays as it is,
    with the field in it (section 6.4).
  - M = N and Q > R: a newer build wrote the Document with additive fields this reader does not
    know. The reader reads it tolerantly, MUST obey the preservation rule (section 6.4), and
    SHOULD tell the user that a newer build wrote it.
  - M > N: it SHOULD open the Document read-only or refuse, because it cannot safely interpret
    newer required fields; if it opens the Document it MUST obey the preservation rule
    (section 6.4).

  Unknown `extensions` are always preserved regardless of version or revision.

- **Writing rule.** A writer at version N that finds a stored `vernacular.json` at version M > N
  MUST NOT replace or remove that file unless the user chose so. It writes its Document to
  `vernacular.format-<N>.json` in the same Folder and SHOULD tell the user. A reader at version N
  that cannot read `vernacular.json` because M > N MAY open the second document file with the
  highest version that is not above N. While a second document file is present, an application
  SHOULD let the user choose between the files, and it MUST keep a copy of every file that a
  choice replaces or removes. A higher `schemaRevision` at the same `schemaVersion` is not a newer
  version under this rule (ADR-0214).

- **Adoption (non-normative).** Versions 8 through 17 predate the revision and each incremented
  `schemaVersion`, including for additive changes. The application writes `schemaRevision` on
  every save, as the highest of the Document's revision, the revision of the previous stored file
  when that file is at the same `schemaVersion`, and its own. Unknown fields that the save keeps
  from a file a newer build wrote stay under that file's revision, so the next read checks them
  tolerantly. The application reads a Document without `schemaRevision`, or with a value that is
  not a non-negative integer, as revision 0. A Document migrated from an older version carries
  no revision until its next save. The application reports a validation error by refusing the
  Document (section 8).

## 8. Schema generation and validation

- **Generated from the types.** The CORE JSON Schema is generated from the `core/model/`
  TypeScript types by a build step (for example `pnpm schema:generate`) and committed to the
  repository at the path of the current version and revision, with a stable `$id`:
  `schema/<version>/vernacular.schema.json` for revision 0 and
  `schema/<version>/revision-<revision>/vernacular.schema.json` above it (section 7, ADR-0178).
  Two validators are generated from that schema into `core/format/generated/`: a strict one, and
  a tolerant one with every `additionalProperties: false` removed. The TypeScript types remain
  the single source of truth; the generated schema is the published artifact. The recommended
  `$id` base is a versioned, repository-scoped URI; resolvable hosting is optional, since a JSON
  Schema `$id` is an identifier first.
- **Validation.** A validator in `core/` validates a Document against a profile (section 3).
  The generated strict validator checks a Document on every read, after migration, and on every
  write, in every build. A Document at a higher `schemaRevision` than the application's is checked
  with the tolerant one (section 7, ADR-0178). Both run as generated code, so the application
  carries no schema compiler. The validators are also used in continuous integration and tests.
- **Refusal and repairs (non-normative).** The application refuses a Document that fails the
  strict check, on every path that reads one: a stored project, an imported file, and a recovery
  snapshot. It writes nothing to the stored file, and it tells the user why. Migrations stay the
  compatibility path for older versions, so a Document that migrates and then passes the check
  opens. A save that finds a fault in the Document still writes it, and the application keeps the
  last stored file that passed the check as a backup. Two repairs remove data, and each is the
  user's choice (ADR-0190). One removes, from an entry under `paint`, each field that only another
  kind of paint entry defines. The other removes each field that the format does not define,
  outside `extensions`. The application offers a repair only when the repaired Document passes the
  strict check and the Document does not come from a higher revision. The user can open the
  repaired Document as a new project, which leaves the stored file as it is. For a stored project
  the user can also replace it, and the application then keeps the stored bytes as a backup. A
  fault of any other kind has no repair.
- **Drift guard.** Continuous integration regenerates the schema and both validators and fails if
  a committed file differs from the regenerated one, keeping the published schema and the
  validators in lockstep with the types. The guard also fails when the generated schema changes
  and neither `schemaVersion` nor `schemaRevision` increments (ADR-0178).
- **Layering.** Generation and validation live in `core/` and `scripts/` only; they import no
  React and no Three.js, consistent with the layer boundaries (ADR-0001). New dependencies (the
  generator and the validator) honor the dependency cooldown and exact-version pinning.

## 9. Test fixtures as conformant Documents

This format is the contract for the project test-fixture corpus.

- Every fixture is a `vernacular.json` Document that MUST validate against the Core profile in
  continuous integration.
- The **minimal valid Document** is `meta` plus one `Floor`, optionally with a single calibrated
  `Underlay`. This is exactly the smallest fixture the floor-plan corpus needs (a scanned plan
  loaded as a calibrated background to trace over), so the format defines the floor of "a valid
  floor plan."
- Richer fixtures add walls, openings, dimensions, and room records, across one or more
  floors. Multi-floor and staggered-elevation states are expressible today (a Document may carry
  several `Floor` entries at different elevations).
- A fixture that needs the actual raster ships as a `.building` Archive carrying the underlay as
  a content-addressed asset, so the corpus's license and attribution data flows into the
  bundle's `ATTRIBUTIONS.md`. The floor-plan corpus metadata can record calibration and a
  representability tier and emit conformant fixture Documents, sharing one provenance chain with
  the source images.

## 10. Non-goals

- Adopting the Industry Foundation Classes (or its JSON serialization) as the native format. It
  remains an exporter and importer seam (ADR-0044).
- Schematizing entities that are not implemented. Reserved names (section 6.5) are named, not
  defined.
- Cryptographic signing of project Documents. Asset-pack signing is already a later hardening
  item (design specification section 4.3); project-file signing is out of scope here.
- A code-plugin runtime. Extensions are data only (design specification sections 2.3 and 4.6).
- A new container technology. The Folder and the ZIP-based `.building` Archive are reused.

## 11. Open questions

- The canonical `$id` host (a published, resolvable schema URL) versus a repository-scoped
  identifier only. The format works with either; hosting is a publication decision for the
  maintainer.
- Whether `packsRequired` (design specification section 3.4) lands in the same `schemaVersion`
  that publishes the schema or a later one. It is a coordinated shared-schema field and is
  reserved here either way.
- Whether the Strict profile ships in the first implementation or follows once a first vendor
  namespace exists.
