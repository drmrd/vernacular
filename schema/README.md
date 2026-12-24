# Schema artifacts

This directory holds the published JSON Schema for the Vernacular Floor Plan Format. The
normative specification is `docs/specs/2026-06-10-vernacular-floor-plan-format.md`; the decision
record is ADR-0047.

## Layout (target)

```
schema/
  <version>/
    vernacular.schema.json    generated CORE schema for that schemaVersion
```

`<version>` matches the project `schemaVersion` (read the live value from
`core/model/factories.ts`; it is 7 or later as integration work advances). Each version
keeps its own committed schema so older Documents validate against the schema they were written
for, and the migration chain moves a Document up to the current version before validation.

## How it is produced

The schema is generated from the TypeScript types in `core/model/`, which remain the single
source of truth. A build step (planned as `pnpm schema:generate`) emits the file above, and it
is committed as the published artifact. Continuous integration regenerates the schema and fails
on drift, so the committed schema and the types never diverge.

The generated schema is validated with a validator in `core/` (Ajv). The Core profile checks the
CORE schema and treats every `extensions` payload as an open object; an optional Strict profile
additionally validates registered vendor namespaces.

## Revisions

An additive change that keeps a schema version, such as a new optional field, is published as a
revision of that version at `schema/<version>/revision-<revision>/vernacular.schema.json`, with a
matching `$id`. The paths that exist without a revision directory count as revision 0 and never
change. The drift check fails when the generated schema differs from the committed one and neither
the version nor the revision has risen. See ADR-0178.

Version 18 has five revisions. Revision 1 adds the optional `fit` field of a placed model.
Revision 2 adds the `tiled-image` surface treatment, which names a texture by content-addressed
reference and carries a rotation in degrees and a tint color. Revision 3 adds the optional
`roofs` of a floor, each an outline of edges with a pitch, overhangs, and an optional plate
height. Revision 4 adds the optional `chimneys` list of the project, whose stacks cross floors.
Revision 5 adds the optional `porches` of a floor, each an outline of attached and open edges
with a deck drop, optional supports, railing, roof, plate height, and wall tie, and its flights
of steps.

Version 19 adds the optional `roomRecords` list of the project and removes `roomOverrides`, which it
rewrites into records. Each record holds a room's user data and binds it to the room by the wall
faces that bound it and an optional anchor point. Revision 1 adds no field: it rewords the
description of the surface treatment to cover roofing patterns and the meaning of `scale`.
Revision 2 adds the optional `profile` of a roof, a list of breaks where the
slope changes with height. Revision 3 adds no field: it rewords the description of the outline of a
porch, which may have inside corners when its corners are square. Revision 4 adds the optional
`profile` of a porch roof, with the shape and the rules of the `profile` of a roof.
Revision 5 adds the optional `bays` of a floor, each a bay window on one wall of that floor with a
position, a width, a depth, and the window of each facet, and the optional `projection` of an
opening, the distance that a window stands out from its wall. Revision 6 adds the optional
`gutter` of a roof edge: a lined trough set into the top of the roof along an eave, with a width, a
depth, and a liner. Revision 7 adds no field: it rewords the description of `paint` to cover the
keys of one room's own floor or ceiling finish. Revision 8 adds the optional `sill` and `lintel` of
an opening, each either none or a stone with an optional height, projection, and extension past the
jambs. Revision 9 adds no field: it rewords the description of `paint` to cover the keys of the
cladding of one wall and of a whole story, and the description of the surface treatment to cover
cladding patterns and the meaning of their `scale`. Revision 10 adds the optional
`finishRegions` list of the project, the parts of walls and ceilings with a finish of their own, and
rewords the description of `paint` to cover the key of a finish region. Revision 11 adds the
optional `brick` of a `pattern` surface treatment, the length, width, and joint of the brick that a
bond is laid in, and rewords the description of the surface treatment to cover it. Revision 12 adds
no field: it rewords the description of `paint` to cover the keys of the walls of a room and of a
whole story, and the description of the surface treatment to cover the coverings of interior walls
and the meaning of their `scale`. Revision 13 adds the optional `deckMaterial` of a porch and the
optional `material` of a flight of its steps, each the id of a porch material; an absent id means
wood. It also adds the optional `cheekWalls` of a flight: the low walls at both of its sides, with a
sloped or level top, a height, and a thickness; the optional `gutter` of a porch edge, with the
shape and the rules of the `gutter` of a roof edge; and the optional `endDepth` of a canted or box
bay, its depth at the side nearer the end of the host wall.

## `$id`

Each version's schema carries a stable, versioned `$id`. A resolvable hosting URL is optional; a
JSON Schema `$id` is an identifier first.

## Status

The generator, the validator, and the committed schema files are produced by the implementation
plan that follows this specification.
