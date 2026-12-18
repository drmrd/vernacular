# Mansard and gambrel roofs

Status: draft, 18 December 2026. Issue #1279. ADR-0284 records the changes this spec makes to
`docs/specs/2026-12-04-roofs-and-porches.md` (the roofs spec).

## 1. Purpose

A mansard roof and a gambrel roof break each slope in two: a steep lower plane rises from the
eave to a level break line, and a shallower upper plane carries on from there. A mansard does this
on every side. A gambrel does it on two opposite sides and ends in gable walls whose top has five
corners. Both forms are common on the houses Vernacular is built for: the Second Empire house and
its mansard, the barn-roofed Dutch Colonial Revival house and its gambrel.

Section 16 of the roofs spec left room for them: "A profile on the roof that gives each eave two
planes. The lowest plane rule and the clipping stay the same." This spec fills in that sentence.

The work covers:

- the stored profile and its rules;
- the derived geometry: faces, lines, gable-end walls, eaves, the height query, and joins with
  other roof bodies;
- finishes for the upper planes;
- the inspector, the commands, and period presets.

Out of scope:

- A flat deck on top of a mansard (an upper pitch of 0). Section 9 explains why.
- Bellcast and kicked eaves. Their profile flattens toward the eave, so it is convex and breaks
  the lowest plane rule.
- A mansard porch roof. Issue #1649 builds it on this work; section 8 says what it needs.
- A different profile on each edge.

## 2. The model

```ts
/** A second, shallower plane above the eave plane of every eave edge. */
export interface RoofProfile {
  /** Height of the break line above the plate, in millimeters. Above 0. */
  breakHeight: number
  /** Rise over run of the upper planes. Above 0 and below the roof's pitch. */
  upperPitch: number
}

export interface Roof {
  // ...every field of the roofs spec, section 4.1...
  /** Absent means one plane on each eave edge. */
  profile?: RoofProfile
}
```

`pitch` stays the pitch of the plane that rises from the eave. On a roof with a profile it is the
lower pitch. The model still stores no form. A mansard is a profile on a roof whose edges read as
hip, and a gambrel is a profile on a roof whose edges read as gable. Any other roof with a profile
is a two-plane version of whatever its edges make, and the form reads as mixed.

The break is stored as a height, not as a horizontal distance from the eave. A designer sizes a
mansard by the story it holds, and the height stays put when the pitch changes.

The rules join those of section 4.4 of the roofs spec. A handler refuses a profile whose
`breakHeight` is not above 0, whose `upperPitch` is not above 0, or whose `upperPitch` is not below
`pitch`. A change to `pitch` that would leave it at or below the upper pitch is refused too.

### 2.1 Schema

`profile` is an optional field with two required numbers inside it, so the change is additive
(ADR-0178). `schemaRevision` goes from 1 to 2 and `schemaVersion` stays at 19, with no migration
step. The schema is published at `schema/19/revision-2/vernacular.schema.json` and refuses unknown
keys inside the profile, as it does on the roof. A document without a profile reads as before. An
older build keeps the field it does not know and writes it back.

The format specification gains `profile` in its Roof entry, with the rules above.

## 3. Geometry

### 3.1 Two planes on each eave

For an eave edge with inward unit normal `n`, a point `e` on the edge, and plate height `h0`:

```
lower(p) = h0 + pitch * dot(p - e, n)

breakRun = breakHeight / pitch
upper(p) = h0 + breakHeight + upperPitch * (dot(p - e, n) - breakRun)
```

The lower plane reaches the break height at `breakRun` from the plate line, and the upper plane
starts there. Because `upperPitch` is below `pitch`, the lower plane is under the upper one before
the break and above it after. So the profile of one eave is `min(lower, upper)`.

The body is the lowest of all its planes: two for each eave edge. This is the lowest plane rule of
section 6.1 of the roofs spec with twice as many planes. Each face is still the footprint clipped
to where its plane is at most every other plane, so each face is convex, and the clipping code
needs only one change: the line where one plane meets another must allow two planes of different
pitch and base height. For a roof with no profile, that line must come out the same in every bit,
so no existing face moves.

The upper planes all rise from the same break height at the same pitch, so they meet one another
along hips and ridges the way the planes of a plain roof do. On a rectangle, a mansard has four
lower faces and four upper faces. At each corner of the break, four planes meet in one point: the
two lower planes along their hip, and the two upper planes along theirs. The face derivation must
treat that point as one corner of four faces.

If the lower planes meet before they reach the break height, as on a narrow roof with a tall
break, the upper planes are never the lowest and get no face. The roof then looks like a plain
roof. That is allowed.

### 3.2 Lines

The crease between a lower plane and the upper plane above it is a new line kind, `break`: a
convex crease where the surface falls the same way on both sides. On a mansard or a gambrel it is
level, at `h0 + breakHeight`. A ridge is also level and convex, but the surface falls away on both
sides of it, so the slope on each side tells the two kinds apart, and height does not. Two planes
of one body with the same pitch meet along the bisector of their eaves, where the surface falls
away on both sides, and a crease between two bodies is a valley wherever the upper body shows. So
a roof with no profile gets no break line, and none of its lines changes kind.

The plan view draws a break line in the crease style, as it draws ridges and hips.

### 3.3 Gable-end walls

The top of a gable-end wall is already the lowest of the planes along the edge (section 6.4 of the
roofs spec). With the upper planes among them, a gambrel's gable wall has a top of five corners:
the plate at each end, the break on each side, and the ridge.

### 3.4 Eaves, soffits, fascias

The soffit, the fascia, and the eave ends belong to the lower plane. They take the lower pitch, as
now, and a profile changes none of them.

### 3.5 Joins with other bodies

The joined pass of section 6.2 of the roofs spec takes each plane of each body with its own pitch
and base. Nothing else in it changes. A cross gable on a gambrel meets the lower and the upper
plane along valleys, and the part of the gambrel under the cross gable is hidden. The run-on of a
porch roof into the roof above it (ADR-0279) reads the upper planes of that roof too.

## 4. Finishes

### 4.1 Surfaces

An upper plane has its own paint key:

| Surface          | Ref                                             | Key                                  |
| ---------------- | ----------------------------------------------- | ------------------------------------ |
| Lower roof plane | `roof-plane`, `roofId`, `edgeId`                | `roof-plane:<roofId>:<edgeId>`       |
| Upper roof plane | `roof-plane`, `roofId`, `edgeId`, `tier: upper` | `roof-plane:<roofId>:<edgeId>:upper` |

The lower plane keeps the key it has today, so a profile added to a painted roof keeps the paint of
its eave planes. An upper plane with no treatment of its own takes the treatment of the whole roof,
not that of the lower plane below it. A mansard usually wears slate on its steep sides and metal
or low-slope roofing on top, so the upper planes should not copy the lower ones.

The roof inspector's "Applies to" list names each plane, lower and upper: "Plane 1 (lower)",
"Plane 1 (upper)", and so on. A roof without a profile keeps "Plane 1", "Plane 2". Removing a roof
removes its upper plane keys with the rest, since they share the `roof-plane` kind.

### 4.2 Texture frames

An upper plane's frame runs along the eave, like the lower plane's, and up its own slope. Its
second axis uses `upperPitch`. Its origin sits one lower slope length below the break line,
measured down the upper plane, so the slope distance at the break is the same on both planes:

```
lowerSlopeLength = breakRun * sqrt(1 + pitch * pitch)
```

Courses of slate or shingle then run on across the break without a jump.

## 5. Plan and 3D views

The plan view draws break lines (section 3.2). The 3D view builds an upper plane as it builds any
roof plane, from its pieces and its frame. The roof scene node lists one plane for each lower face
group and one for each upper face group, each with its own surface ref.

## 6. Inspector and commands

The Form picker offers Mansard next to Hip, and Gambrel next to Gable, wherever the outline can
take the plain form. It shows Mansard or Gambrel when the roof has a profile and its edges read as
hip or gable.

- A click on Mansard or Gambrel sets the edge kinds of the plain form, the pitch, and the profile
  from the period preset (section 7). This is one command and one undo step.
- A click on Hip, Gable, or Shed on a two-plane roof removes the profile and sets the plain pitch
  of the period preset, again in one step. A steep lower pitch left on a plain roof would surprise
  the user.
- A two-plane roof shows two more fields under Pitch: Break height, a length, and Upper pitch,
  shown like Pitch. They dispatch `floor/set-roof-parameters`, which now carries the profile.

The new command is `floor/set-roof-form`. It names edge kinds, as `floor/set-roof-edge-kind`
does, and the roof parameters, as `floor/set-roof-parameters` does, and applies both. Parameters
without a profile clear it, as parameters without a plate height clear that.

## 7. Period presets

A new registry, beside the roof presets, gives each period a starting pitch and profile for each
form. The values are first guesses for the owner to check against period sources before they ship.
They are not claims about history.

| Period                               | Mansard: pitch, break, upper | Gambrel: pitch, break, upper |
| ------------------------------------ | ---------------------------- | ---------------------------- |
| Colonial, Early Republic, Antebellum | 2.5, 2100 mm, 0.33           | 1.5, 1500 mm, 0.6            |
| Victorian, Edwardian                 | 3, 2400 mm, 0.25             | 1.75, 2100 mm, 0.5           |
| Interwar                             | 2.5, 2100 mm, 0.33           | 2, 2400 mm, 0.5              |
| Postwar, Contemporary, Unknown       | 2, 1800 mm, 0.25             | 1.5, 1800 mm, 0.5            |

The overhang is the one from the roof preset of the period.

## 8. A mansard porch roof

Issue #1649 puts a mansard on a porch. The body of a porch roof is a `Roof` that `porchRoof`
builds from the porch, so the geometry of this spec carries over. That work needs:

- an optional `profile` on the porch roof, copied onto the body by `porchRoof`;
- the upper plane key for a porch roof: `porch-roof:<porchId>:<edgeId>:upper`;
- a Mansard button in the porch inspector.

`RoofProfile` is exported from `core/` for that use.

## 9. Why there is no flat deck

A mansard often has a flat or nearly flat deck. An upper pitch of 0 makes every upper plane the
same level plane. The face derivation splits the roof by where each plane is lowest, and two
coincident planes have no line between them, so it would need a rule to merge them into one face.
The deck also needs its own finish key and its own line where it meets the upper planes. A very
low upper pitch, such as 0.05, looks almost the same and needs none of this, so the deck waits for
its own issue.

## 10. Acceptance

From issue #1279:

1. A mansard body shows four steep lower planes and a shallow top that meet at a level break
   line.
2. A gambrel shows two-plane slopes on two sides, and its gable-end walls follow the two-plane
   outline.
3. A cross gable on a gambrel joins it along valleys.
4. Save and reload keep the profile, and an older document opens unchanged.
5. The inspector offers Mansard and Gambrel with period presets, and the upper and lower planes
   take separate finishes.

A scene baseline of an invented test house with a mansard main block and a gambrel wing covers
items 1 to 3 in 3D.
