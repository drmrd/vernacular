# Mansard and gambrel roofs

Date: 2026-12-18
Status: accepted on 2026-12-18
Issues: #1279 (mansard and gambrel roofs) and #1689 (join a roof only with the roofs that can touch
it)
Decision record: ADR-0284, which records the changes this spec makes to
`docs/specs/2026-12-04-roofs-and-porches.md` (the roofs spec).

## 1. Purpose

A mansard roof and a gambrel roof break each slope in two: a steep lower plane rises from the
eave to a level break line, and a shallower upper plane carries on from there. A mansard does this
on every side. A gambrel does it on two opposite sides and ends in gable walls whose top has five
corners. The upper part of a mansard is often a flat deck. Both forms are common on the houses
Vernacular is built for: the Second Empire house and its mansard, the barn-roofed Dutch Colonial
Revival house and its gambrel.

Section 16 of the roofs spec left room for them: "A profile on the roof that gives each eave two
planes. The lowest plane rule and the clipping stay the same." This spec fills in that sentence.

The work covers:

- the stored profile and its rules;
- the derived geometry: faces, lines, gable-end walls, eaves, the height query, and joins with
  other roof bodies;
- a flat deck, where the pitch above the break is 0;
- finishes for the upper planes and the deck;
- the inspector, the commands, and period presets.

Out of scope:

- More than one break on a roof. The stored field and the geometry allow it, and the rules refuse
  it for now (section 9).
- Bellcast and kicked eaves. Their profile flattens toward the eave, so it is convex and breaks
  the lowest plane rule.
- A mansard porch roof. Issue #1649 builds it on this work; section 8 says what it needs.
- A different profile on each edge.

## 2. The model

```ts
/** Level breaks in the slope of every eave edge, from the eave up (ADR-0284). */
export interface RoofProfile {
  /** Exactly one entry for now. The schema sets no upper limit. */
  breaks: RoofBreak[]
}

/** A level line where the slope of each eave changes to a shallower pitch. */
export interface RoofBreak {
  /** Height of the break line above the plate, in millimeters. Above 0. */
  height: number
  /** Rise over run of the planes above the break. 0 gives a level deck. */
  pitchAbove: number
}

export interface Roof {
  // ...every field of the roofs spec, section 4.1...
  /** Absent means one plane on each eave edge. */
  profile?: RoofProfile
}
```

`pitch` stays the pitch of the plane that rises from the eave. On a roof with a profile it is the
lower pitch.

Each value that shapes the roof is stored on that roof: the lower pitch in `pitch`, and the
break height and the pitch above it in the profile. The period presets of section 7 fill them in
when the user picks Mansard or Gambrel, and from then on they are the roof's own values, edited
in the inspector. The geometry never reads the period, so two mansards in one project can
differ.

The model still stores no form. A mansard is a profile on a roof whose edges read as hip, and a
gambrel is a profile on a roof whose edges read as gable. Any other roof with a profile is a
two-plane version of whatever its edges make, and the form reads as mixed.

The break is stored as a height above the plate, not as a horizontal inset from the eave. A
designer sizes a mansard by the story it holds, and the height stays put when the lower pitch is
edited. It also stays a usable number as the lower plane nears vertical, while an inset shrinks
toward 0.

The rules join those of section 4.4 of the roofs spec. A handler refuses a profile:

- whose `breaks` does not hold exactly one entry;
- whose break `height` is not above 0;
- whose `pitchAbove` is below 0 or not below `pitch`.

A change to `pitch` that would leave it at or below the pitch above the break is refused too.

### 2.1 Schema

`profile` is an optional field, so the change is additive (ADR-0178). Inside it, `breaks` is an
array of at least one entry, and each entry has two required numbers. The schema sets no upper
limit on the entries, so a later release can allow a second break without a schema change.
`schemaRevision` goes from 1 to 2 and `schemaVersion` stays at 19, with no migration step. The
schema is published at `schema/19/revision-2/vernacular.schema.json` and refuses unknown keys in
the profile and in each break, as it does on the roof. A document without a profile reads as
before. An older build keeps the field it does not know and writes it back.

The format specification gains `profile` in its Roof entry, with the rules above.

## 3. Geometry

### 3.1 Two planes on each eave

For an eave edge with inward unit normal `n`, a point `e` on the edge, and plate height `h0`,
with `d = dot(p - e, n)`:

```
lower(p) = h0 + pitch * d

breakRun = height / pitch
upper(p) = h0 + height + pitchAbove * (d - breakRun)
```

The lower plane reaches the break height at `breakRun` from the plate line, and the upper plane
starts there. Because `pitchAbove` is below `pitch`, the lower plane is under the upper one before
the break and above it after. So the profile of one eave is `min(lower, upper)`.

The body is the lowest of all its planes: two for each eave edge. This is the lowest plane rule of
section 6.1 of the roofs spec with more planes. Each face is still the footprint clipped to where
its plane is at most every other plane, so each face is convex, and the clipping code needs only
one change: the line where one plane meets another must allow two planes of different pitch and
base height. For a roof with no profile, that line must come out the same in every bit, so no
existing face moves.

The upper planes all rise from the same break height at the same pitch, so they meet one another
along hips and ridges the way the planes of a plain roof do. On a rectangle, a mansard has four
lower faces and four upper faces. At each corner of the break, four planes meet in one point: the
two lower planes along their hip, and the two upper planes along theirs. The face derivation must
treat that point as one corner of four faces.

If the lower planes meet before they reach the break height, as on a narrow roof with a tall
break, the upper planes are never the lowest and get no face. The roof then looks like a plain
roof. That is allowed.

The geometry is written for a list of breaks, each adding a plane above the last, so the limit of
one break lives in the rules and the inspector alone.

### 3.2 The deck

When `pitchAbove` is 0, every plane above the break is the same level plane at `h0 + height`. The
derivation makes that one plane for the whole roof, not one for each eave edge, so there are no
coincident planes to merge. The deck plane belongs to no edge. Its face is the part of the
footprint where it is lowest: on a mansard, the polygon inside the break lines; on a gambrel, a
strip between the two break lines that runs out to both gable edges.

A sloped plane meets the deck where it reaches the deck height. The crease formula must handle a
level plane without dividing by its pitch of 0, and it must still give the same bits as today for
two planes of one pitch.

### 3.3 Lines

The crease between a lower plane and the plane above it is a new line kind, `break`. A convex
crease is a ridge or a hip when the surface falls away from it on both sides. It is a break when
one side falls away and the other side rises gently, as on an upper plane, or stays level, as on
a deck. On a mansard or a gambrel the break is level, at `h0 + height`. A ridge is level too, so
the slope on each side tells the two kinds apart, and height does not. Two planes of one body with
the same pitch meet along the bisector of their eaves, where the surface falls away on both sides,
and a crease between two bodies is a valley wherever the upper body shows. So a roof with no
profile gets no break line, and none of its lines changes kind.

The plan view draws a break line in the crease style, as it draws ridges and hips.

### 3.4 Gable-end walls

The top of a gable-end wall is already the lowest of the planes along the edge (section 6.4 of the
roofs spec). With the upper planes among them, a gambrel's gable wall has a top of five corners:
the plate at each end, the break on each side, and the ridge. With a deck it has four, and the
top runs level between the two breaks.

### 3.5 Eaves, soffits, fascias

The soffit, the fascia, and the eave ends belong to the lower plane. They take the lower pitch, as
now, and a profile changes none of them.

### 3.6 The height query

The height of the body at a point is the lowest of all its planes, the deck included. Over a deck
it is `h0 + height`.

### 3.7 Joins with other bodies

The joined pass of section 6.2 of the roofs spec takes each plane of each body with its own pitch
and base. Nothing else in it changes. A cross gable on a gambrel meets the lower and the upper
plane along valleys, and the part of the gambrel under the cross gable is hidden. A wing that
rises above a deck meets it along a level valley. The run-on of a porch roof into the roof above
it (ADR-0279) reads the upper planes and the deck of that roof too.

A roof is joined only with the bodies whose footprint boxes can touch its own (ADR-0267). Roofs
that stand apart are each derived on their own, so a plan of many separate roofs gives the same
geometry as before and costs about what the same roofs cost one at a time.

## 4. Finishes

### 4.1 Surfaces

An upper plane and a deck each have their own paint key:

| Surface          | Ref                                         | Key                                    |
| ---------------- | ------------------------------------------- | -------------------------------------- |
| Lower roof plane | `roof-plane`, `roofId`, `edgeId`            | `roof-plane:<roofId>:<edgeId>`         |
| Upper roof plane | `roof-plane`, `roofId`, `edgeId`, `tier: 1` | `roof-plane:<roofId>:<edgeId>:upper-1` |
| Deck             | `roof-deck`, `roofId`                       | `roof-deck:<roofId>`                   |

The tier counts the breaks below a plane. A later profile with a second break gives `upper-2`
keys, and the keys stored today keep their meaning. The deck has one key for the whole roof, since
it belongs to no edge. It is a kind of its own, not an edge id, so it cannot clash with an edge
whose id happens to read `deck`.

The lower plane keeps the key it has today, so a profile added to a painted roof keeps the paint of
its eave planes. An upper plane or a deck with no treatment of its own takes the treatment of the
whole roof, not that of the lower plane below it. A mansard usually wears slate on its steep sides
and metal or low-slope roofing on top, so the top should not copy the sides.

The roof inspector's "Applies to" list names each plane, lower and upper, and the deck: "Plane 1
(lower)", "Plane 1 (upper)", and so on, then "Deck". A roof without a profile keeps "Plane 1",
"Plane 2". The list shows a plane above a break, and the deck, only when the roof by itself has a
face for it. A break above the ridge, or slopes that meet below the break, leave out the planes
above it, and another roof that covers a plane does not change the list. Removing a roof removes
its upper plane keys and its deck key with the rest.

### 4.2 Texture frames

An upper plane's frame runs along the eave, like the lower plane's, and up its own slope. Its
second axis uses `pitchAbove`. Its origin sits one lower slope length below the break line,
measured down the upper plane, so the slope distance at the break is the same on both planes:

```
lowerSlopeLength = breakRun * sqrt(1 + pitch * pitch)
```

Courses of slate or shingle then run on across the break without a jump.

A deck has no slope to follow. Its frame lies level at the deck height. The first axis runs along
the roof's first eave edge in outline order, and the second axis along that edge's inward normal.
Both are measured from the plan origin, as on a roof plane, so seams on a rectangular deck run
parallel to a wall and the texture stays put when the outline is resized.

## 5. Plan and 3D views

The plan view draws break lines (section 3.3). The 3D view builds an upper plane or a deck as it
builds any roof plane, from its pieces and its frame. The roof scene node lists one plane for each
lower face group, one for each upper face group, and one for the deck, each with its own surface
ref.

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
  shown like Pitch. Upper pitch accepts 0, which makes a deck. The fields dispatch
  `floor/set-roof-parameters`, which now carries the profile.

The preset only gives the first values. Pitch, Break height, and Upper pitch are the roof's own
from then on, and a later change of the project's period does not move them.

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
| Victorian                            | 3, 2400 mm, 0 (flat deck)    | 1.75, 2100 mm, 0.5           |
| Edwardian                            | 3, 2400 mm, 0.25             | 1.75, 2100 mm, 0.5           |
| Interwar                             | 2.5, 2100 mm, 0.33           | 2, 2400 mm, 0.5              |
| Postwar, Contemporary, Unknown       | 2, 1800 mm, 0.25             | 1.5, 1800 mm, 0.5            |

A new roof takes its overhang from the roof preset of the period. A change of form keeps the
overhang the roof already has. The Victorian mansard starts with a flat deck, by the owner's
ruling: its upper pitch is 0, so the upper planes become one level deck plane (section 3.2). No
other preset starts with a deck.

## 8. A mansard porch roof

Issue #1649 puts a mansard on a porch. The body of a porch roof is a `Roof` that `porchRoof`
builds from the porch, so the geometry of this spec carries over. That work needs:

- an optional `profile` on the porch roof, copied onto the body by `porchRoof`;
- the upper plane key for a porch roof, `porch-roof:<porchId>:<edgeId>:upper-1`, and the deck
  key, `porch-roof-deck:<porchId>`; ADR-0290 gives both;
- a Mansard button in the porch inspector.

`RoofProfile` and `RoofBreak` are exported from `core/` for that use.

## 9. Extending the profile

ADR-0284 treats the conventions of ADR-0245 as provisional: one plane on each eave edge, one pitch
for a roof, and the lowest plane rule. They are a starting point that later roof designs extend.
This spec is the first such extension, and the profile is shaped so that the next ones add to it
rather than replace it:

- A roof with three pitches, as on some barns, is a second entry in `breaks`. The schema and the
  geometry already take it. The rules, the inspector, and the finish list would change.
- A different profile on each edge would be an optional profile on the edge that overrides the
  roof's.
- A curved or bellcast profile cannot be written as breaks. It would add a field beside `breaks`,
  and, being convex, it would need a rule other than the lowest plane.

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

Added by this spec:

6. A mansard with an upper pitch of 0 shows a level deck inside its break lines, and the deck
   takes a finish of its own.
7. Pitch, Break height, and Upper pitch are stored on each roof and edited in the inspector.

From issue #1689:

8. A plan of 20 separate roofs gives the same scene nodes as joining every roof with every other
   body, and a roof that stands apart is derived against no other body.

A scene baseline of an invented test house with a decked mansard main block and a gambrel wing
covers items 1 to 3 and 6 in 3D.
