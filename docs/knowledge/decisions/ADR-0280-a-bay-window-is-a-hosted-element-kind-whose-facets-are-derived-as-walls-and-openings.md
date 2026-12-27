---
slug: decisions/ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings
title: 'ADR-0280: A bay window is a hosted element kind whose facets are derived as walls and openings'
type: decision
tags: [bay-windows, openings, walls, rooms, element-kinds, derived-geometry, schema, public-beta]
related:
  [
    decisions/ADR-0006-registry-pattern,
    decisions/ADR-0026-room-derivation-planar-face-enumeration,
    decisions/ADR-0121-opening-type-conversion-resets-type-defining-dimensions,
    decisions/ADR-0122-opening-edits-clamp-against-neighbors,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference,
    decisions/ADR-0263-an-element-kind-carries-its-remove-and-its-translate-and-two-commands-apply-them,
    decisions/ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool,
    decisions/ADR-0300-a-canted-or-box-bay-stores-a-second-depth-and-its-front-stands-at-the-angle-the-two-depths-give,
    decisions/ADR-0306-paint-keeps-its-place-on-a-bay-when-the-bay-type-changes,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-bay-and-bow-windows.md,
    docs/plans/2026-12-18-bay-and-bow-windows.md,
    docs/specs/2026-12-07-element-descriptors-and-scene-view.md,
    docs/specs/2026-06-07-openings-doors-and-windows.md,
    core/model/types.ts,
    core/elements/element-kind.ts,
    core/elements/element-edit.ts,
    core/scene/wall-edit.ts,
    core/topology/wall-graph.ts,
    core/topology/wall-network.ts,
    core/topology/room-records.ts,
  ]
status: current
updated: 2026-12-26
---

# ADR-0280: A bay window is a hosted element kind whose facets are derived as walls and openings

## Status

Accepted on 18 December 2026 with the plan `docs/plans/2026-12-18-bay-and-bow-windows.md`, for
issue #1542. The owner approved the design and ruled on its eight open choices, which section 16
of `docs/specs/2026-12-18-bay-and-bow-windows.md` records. This record carries those rulings. The
code follows it, and the plan lists the cycles in which it was built.

## Context

A bay window projects from a wall and changes the room, the floor, and the area. The openings
specification set projecting windows aside for that reason, and the main design specification asks
that elements on a wall share one host relation so that a bay can reuse it. Issue #790 asks ten
questions about the feature, and #1542 asks for a record that fixes the data model.

Four facts of the code matter here.

1. Rooms are derived from the wall network and never stored (ADR-0026). The room polygon, the
   clear polygon, the thickness-aware area, the mitered wall footprints, and the floor slab all
   come from the walls that enter the network.
2. Walls and openings reach the plan, the export, and the 3D view as lists of wall nodes and
   opening nodes. The plan drawer and the 3D wall builder each build a wall graph from the wall
   nodes. The unification of those graphs (#687) is not finished.
3. Hit tests, the marquee, and 3D picking return the element reference that a node carries
   (ADR-0257). They do not build one from the kind of the list a node sits in.
4. The element descriptor design left the host relation to be designed "when the second hosted
   kind arrives, so that it is drawn from two real cases". Openings are the first hosted kind. The
   wall kind removes them in its own remove function until then.

A wall is a straight segment today. Curved walls (#80) have not landed.

## Decision

1. **A bay is a new element kind, `bay`, with its record on the floor.** `Floor.bays` is an
   optional list. A record names its host with `hostWallId`, its place with `position` (millimeters
   from the start of the wall to the center of the bay, as an opening has it), and the `side` of
   the wall it projects from.

2. **The record stores numbers, not geometry.** It holds `type`, `width`, `depth`, `sideAngle` and
   the optional `endSideAngle` for a canted bay or `segments` for a bow, and the optional
   `support`, `headHeight`, `wallThickness`, `glazing`, `facets`, and `extensions`. Width and depth
   are stored at wall centerlines. The record holds side angles and not facet lengths, so that a
   resize keeps the angles. One angle gives a bay with equal sides. A second angle for the side
   nearer the end of the host wall gives sides of unequal length, and the front takes what is left
   of the width. The front stays parallel to the host wall. (Changed on 26 December 2026: a canted
   or box bay may store a second depth, which sets its front at an angle. See ADR-0300.) The record
   holds no facet walls and no window openings.

3. **Derivation expands a bay into walls and openings.** A pure function in `core/bay/` turns each
   bay into facet walls, a window for each facet that has a window setting, and an open stretch of
   the host wall. The facet walls enter the wall network and the wall node list. The windows enter
   the opening list, hosted on their facets. Ids are stable: `bay:<bay id>:facet:<n>` and
   `bay:<bay id>:window:<n>`.

4. **The host wall is open in derivation only.** The stored wall is not split or changed. The wall
   graph takes open stretches for a wall and drops the edges inside them. The pieces on each side
   keep the id of the wall. The three places that build a wall graph today pass the stretches
   through.

5. **Room derivation does not know what a bay is.** With the facets in the network and the host
   wall open, the room walk finds one room that includes the projection, and the thickness-aware
   area counts it. The binding of room records counts a facet as its host wall when it compares
   exact wall sets, so a record from the version 19 migration keeps its room. A record names the
   faces of its room without the facets of its bays, so it still binds when a bay is added,
   changed, or deleted.

6. **Every derived part carries the element reference of the bay.** A facet node sits in the wall
   list and a window node in the opening list, and both name `{ kind: 'bay', id }`. Selection, the
   marquee, and 3D picking then select the bay with no change. A node whose reference names
   another kind is a part, and lists that show one row for each element skip parts. One node of
   the kind `bay` carries the outline, the stored values, and whether the bay fits.

7. **The bay work builds the host relation.** The relation is the stored fields of ruling 1 and
   two optional fields of an element kind: `hostOf(project, id)`, which the shared move operation
   reads so that an element selected with its host is not moved twice, and
   `withoutHosted(project, removed)`, which the shared remove operation calls so that a removed
   host takes its hosted elements along in the same undo step. The opening kind takes both first.
   The wall kind stops naming openings. A host that moves needs no rule, because the position is
   relative. A host that becomes too short is handled in derivation: the position is clamped, and
   a bay that still does not fit is set aside with its record kept.

8. **Bay types are registry data.** `core/registries/bay-types.ts` holds `canted-bay`, `box-bay`,
   and `bow-window`. An entry names a form (`canted`, `box`, or `bow`), default values, and
   presets. A preset fills fields at placement and is not stored. A type conversion resets the
   values that define the type, as ADR-0121 rules for openings.

9. **A bow is a run of equal straight facets on an arc.** It has three to nine facets and does not
   wait for curved walls.

10. **An oriel is a support setting.** `support: 'bracket'` on any bay marks it. It changes the 3D
    form and one rule, and nothing in room derivation.

11. **A garden window is a window type.** It is an entry of the element type registry with a
    projection, and an opening gains the optional field `projection`. It does not change the room.

12. **The rules hold in the command handlers** (ADR-0179): the host exists, the bay fits, the
    facets close, the span overlaps no opening and no other bay, and no other wall meets the host
    inside the span. A dragged opening stops at a bay as it stops at another opening, and one
    given a wider width slides clear of it (ADR-0122).

13. **The schema change is a revision.** `Floor.bays` and `Opening.projection` are both
    published in revision 5 of schema version 19 (ADR-0178). Revision 4 holds the profile of a
    porch roof, which landed first. Neither field needs a migration step.

14. **A bay belongs to one floor.** A bay through two stories is one bay on each floor, with no
    link between them. Other floors draw nothing for a bay.

15. **Each facet has its own window setting.** `facets` lists one entry for each facet, and an
    entry holds an optional `window` with a type, an optional width, a height, a sill height, and
    an optional offset from the middle of the clear span between the posts of the facet. A facet
    with no `window` is blank. A window with no width fills its facet. `glazing` is the default
    window of the bay, and a new facet takes a copy of it. The command `floor/set-bay-facet-windows` sets or clears the window of one
    or more facets in one undo step. The owner wants three forms in time: one rule for the bay, a
    setting for each facet, and windows that the user places. The default with its apply-to-all
    action gives the first, and `facets` is the second. The third needs no change to the file
    format: a placed window will be an ordinary opening whose `hostWallId` is a facet id, which is
    why ruling 3 fixes those ids now.

16. **What is stored and what is measured are two different things.** The file stores centerlines.
    The inspector shows and accepts the width, the depth, and each facet length at the outer or
    the inner face of the walls, where a tape measure reaches, and the user picks the face. Two
    pure functions in `core/bay/` convert between stored values and measures at a face. They use
    the mitered corners of the wall footprints, so a number in the inspector matches the drawn
    wall. The choice of face is an editor setting that holds for the session only, starts on the outer face, and is not saved in
    the plan file.

## Alternatives considered

- **An opening type that carries a footprint.** The openings specification leaned this way. A bay
  holds three or more windows and its own walls, so the opening record would have to hold other
  openings, and every reader of openings would have to learn the footprint.
- **A group of drawn walls and placed windows.** The parts would be real records, and the editor
  would keep them together. A move, a resize, or a change of angle would then rewrite several
  records in step, and a part edited on its own would break the bay. Nothing would hold the width
  or the depth.
- **A bay kind that draws and builds its own walls.** The kind would give plan primitives for the
  facets and an `engine/` builder for the 3D form. The joints with the host wall would then be
  made twice, once by the wall code and once by the bay code, and room derivation would still need
  the facets as walls. The 3D view would show a hole in the wall until the builder existed.
- **Splitting the stored host wall.** Two walls would replace one when a bay is placed. The
  openings, paint, and room records of the wall would have to be divided, and removing the bay
  would have to join them again.
- **Leaving the host relation for trim.** The bay would add its own cascade inside the wall kind.
  That puts a second special case into the wall code, and the relation would later be drawn from
  three kinds with two to rewrite.
- **A bow as an arc.** It waits for curved walls, which have no date. Most real bow windows are
  made of flat sashes, so the faceted form also matches how they are built.
- **An oriel as a type of its own.** An oriel can be canted, square, or bowed, so a type would
  have to repeat each form.
- **One window rule for all facets.** The first draft had it. Real bays have facets with different
  windows and facets with none, so the owner ruled for a setting on each facet.
- **Storing facet lengths.** A bay would then lose its angle whenever it was widened or deepened.
  The stored angles keep it, and the inspector still accepts lengths.
- **Storing the corner points of the bay.** That would allow any polygon, a skewed front included.
  Every edit would then have to hold the points to the rules, and no field would say that a bay
  is a 45 degree bay.
- **Storing measures at a wall face.** A stored value would then change its meaning with the wall
  thickness, and walls are stored by their centerlines everywhere else.

## Consequences

- Rooms, area, wall joints, the floor slab, the ceiling, wall voids, and window fills work for a
  bay through the code that draws walls and openings today. The 3D view shows the bay as soon as derivation lands, with no gap
  in the wall.
- The wall list now holds nodes that are not drawn walls. Code that takes a wall node and looks
  for a stored wall must accept a miss. A survey found that every such place does today. New code
  has to keep to that.
- The wall graph gains the idea of an open stretch, in three places until #687 joins them.
- The wall kind no longer names openings, and a third hosted kind needs no change to it.
- A facet has an id that is used as a wall id in paint keys and in room record faces. The id is
  stable while the bay keeps its facet count. [[ADR-0306-paint-keeps-its-place-on-a-bay-when-the-bay-type-changes]]
  says where the paint goes when a type change alters the count.
- A length in the inspector differs from the stored value by a term in the wall thickness. For a
  canted bay 2400 mm wide at centerlines with 45 degree sides and walls 150 mm thick, the outer
  face reads 2462 mm and the inner face 2338 mm. Tests pin both.
- A facet window that no longer fits after a resize is moved and narrowed in derivation, or left
  out when the facet is too short, and its setting stays in the record.
- A porch edge does not attach to a facet, because porch attachment reads drawn walls.
- Files gain an optional field, and older files open unchanged.

## Known limits and follow-ups

- The roof over a bay is a roof element that the user draws (#1034, #1556).
- Brackets and corbels of an oriel, the glazed box of a garden window in 3D, a window seat, and a
  lower ceiling in the bay are not built.
- Windows placed on a facet with the Window tool, and so two windows in one facet, are a
  follow-up. The file format is ready for them.
- A front facet that is not parallel to the host wall (the owner ruled that the front stays
  parallel in this release, and a follow-up issue covers a skewed front; since 26 December 2026
  ADR-0300 covers it), bow facets of unequal length, bays at a
  corner, and turrets are out of scope.
- No link ties the bays of a bay that runs through several stories. Each is edited on its floor.
- A wall drawn later to meet the host wall inside a bay is not refused. It does not divide the
  room: a partition drawn into the span of a bay leaves one room.
- A wall that runs along the host wall and covers the whole bay is not found by the rules, because
  it ends outside the bay and never crosses the host wall.
- No rule looks at the projection. A bay that crosses another wall, or the near wall at a sharp
  corner, is accepted, and the room behind it can then be cut into slivers.
- A bay drawn by hand as angled walls keeps working and is not converted. A convert command is a
  follow-up issue.

## Note (2026-12-21): the Bay window tool flips the side with `F`

While the Bay window tool is armed, plain `F` moves the candidate bay to the other side of its
wall, and a second `F` moves it back. The tool matches the lowercased key with no Ctrl, Cmd, Alt,
or Shift held, so Caps Lock still flips and Cmd+F or Ctrl+F stays the browser's find. The tool
claims the press, and the plan's live region says "Bay window flipped to the other side of the
wall" or "Bay window flipped back". The flip holds while the candidate moves by the arrow keys or
the pointer. It ends when a bay is placed and when the tool is left, so the next bay goes on the
usual side again.

The flip is an option of `placeBay` (`flipped`). It takes the side opposite to the usual one before
the bay is slid along the wall and checked, so the rules judge the side the bay will stand on.

Three reasons decide the key:

- The keymap spec (`docs/specs/2026-07-06-keyboard-and-command-model.md`) keeps `H` and `F` as the
  flip toggles of a selected opening. A bay is a hosted element with windows in a wall, so one
  letter for a flip to the other side serves both.
- The precedence ladder of ADR-0155 puts a claim of the armed tool above the global keys, and
  ADR-0283 moves fit to content to the global rung. In that end state the tool's `F` wins with no
  special case, as the Chimney tool's `R` does (ADR-0288).
- Fit to content holds `f` only until issue #1687 settles the reserved Furniture letter. The bay's
  key on the tool rung is not affected by that choice.

Two keys were not taken. `Y` is Mirror, which swaps the left and right of a piece against its wall;
a bay has a left and a right side of its own, so Mirror is a separate later feature. Shift+F is the
reserved anchor that arms the Furniture tool, and a chord is harder for one-handed, switch, and
sticky-key users.

Fit to content stands down for a press that a tool claimed (ADR-0155, update of 2026-12-21). It
still fits under Select, under every tool that does not claim `F`, and from the Fit to content
button. The bay tool options have no visible flip control yet, so a touch user cannot flip; a
follow-up issue covers it.

Tests: `core/bay/place-bay.test.ts`, `editor/elements/bay/bay-tool-keyboard.test.tsx`, and
`editor/elements/bay/bay-tool-announce.test.tsx`.

## Note (2026-12-21): the bow presets grow with their lights, and the post follows the sash type

Two parts of the design specification changed, and this note records why.

The first change is the table in section 14. It gains the rows "Bow window, 4 lights" (2000 by 300)
and "Bow window, 6 lights" (2800 by 650) beside the 5 lights row (2400 by 450). The rows were
missing when the bow was built. Each light stays about 520 to 530 mm wide on the centerline, so a
bow of more lights is wider and deeper. The alternative, 2400 by 450 for every count, would have
made the lights 651, 522, and 435 mm wide, which no period bow does. The bow tool also starts at
the preset whose values equal the defaults of the type, so a new bow starts at 5 lights.

The second change is the jamb of a bow, in section 11 and section 14. The first draft kept 150 mm
for every type. On the 5 facet sample bow that leaves 222 mm of glass per light, 73 mm at 7 facets,
and none at 8 or 9 facets. The owner asked what is most accurate, and a search of period joinery
texts gave this: a double-hung sash with hidden weights needs a box mullion of about 100 mm on the
face, and fixed or casement lights use a solid mullion of 50 to 95 mm. No source gives 150 mm for
the post between sashes, and none gives a figure for a bow in particular, so confidence is low to
moderate. On 2026-12-21 the owner chose a rule by sash type. The post between two bow facets is
100 mm where either facet has a hung sash, double-hung or single-hung, and 50 mm otherwise. Each
facet keeps half of the post at a shared end and the whole jamb of its own sash at the host wall.
A 100 mm post drops to 50 mm where either facet beside it would have less than 100 mm of glass.
The canted and box bays keep 150 mm, and a bow no longer reads the `jamb` of its `glazing`.

On 2026-12-22 a ruling corrected a first reading that put the whole figure at each facet end and
so doubled the post. The owner was shown a mullion, one member between two lights, and the width
of a window already includes its 60 mm sash stiles, so the post is the solid wall between two
voids. The stored record does not change, so no schema revision follows. A bow window offset is
now measured from the middle of the clear span between the posts of its facet; where the two
posts differ, that is not the middle of the facet. Plan row 56a carries the work.

## Note (2026-12-22): a bow jamb keeps clear of the miter of its corner

The post rule of the note above gives fixed jambs: 25 or 50 mm at a shared end, and 50 or 100 mm at
the host wall. That fails on a deep bow of few facets or on a thick wall. Where two walls meet at an
angle, the shorter of their faces stops short of the corner of the centerlines. The 3D wall build
moves only the end columns of a face to the miter, so a void that reaches past the end of the
shorter face folds the wall face over. A 3 facet casement bow 2400 mm wide and 720 mm deep on a
150 mm wall has a setback of 28 mm at each inner corner against a 25 mm half post.

So each jamb of a bow now has a floor: the miter setback of its corner plus 12.5 mm, a stout
glazing bar of wall past the corner of the shorter face. The jamb is the larger of the post jamb
and the floor. Between two facets the setback is `(t / 2) * tan(turn / 2)` for facet walls `t`
thick. At the host wall it is `|h - t * cos(a)| / (2 * sin(a))`, where `h` is the host
thickness and `a` is the angle at which the end facet leaves the host wall. A first version read
only `t` there, which is right only when the two thicknesses are equal. A timber bow on a
masonry wall, or a bay with a `wallThickness` of its own, still folded. `h` is the effective
thickness of the host wall, the total of its construction profile where it has one, as the wall
footprint and the inspector already read it. The command checks and the drawn window read the same
value.

The floor sits in core, in the jambs of a facet, so the plan, the inspector, the command check,
and the 3D build all agree on one window. Clamping only in the engine would draw a window that
differs from the stored and measured one. The 100 mm glass guard reads the floored jambs, so a
post drops wherever the floor would leave less than 100 mm of glass. The three presets keep their
windows, since their floors stay under the post jambs. The canted and box bays keep their 150 mm
jamb and take no floor yet; the same fold can reach a box bay on a very thick wall, which is left
for a follow-up. The stored record does not change, so no schema revision follows.

## Note (2026-12-23): canted and box bay jambs keep clear of the miter too

The two notes above say that canted and box bays keep a 150 mm jamb, and the note of 2026-12-22 says
they take no miter floor yet. Both statements are out of date (issue #1720). On thick walls the wall
beside a window at a corner folded over into the window frame in the 3D view. This happened to a box
bay with 400 mm facet walls, to a box bay on a 316 mm host wall, and to a 45 degree canted bay with
100 mm facet walls on that host wall.

Each end of a facet of a canted or box bay now keeps the larger of the `jamb` of its `glazing` and
the miter floor of that corner, which is the miter setback plus 12.5 mm. The setbacks are those of
the note of 2026-12-22. The two sides of a canted bay can differ, so each corner reads its own side.
Core takes the setback from the face spans of the facets (`facetFaceSpans`), which the inspector
already measures from: it is where the shorter of the two faces starts or ends. All bay forms share
that one calculation, and bow windows do not change. The spans read the stored side angles, so a bay
that a file gives a depth of 0 still has a jamb and opens in the inspector, where the user can
correct it.

A bay on 150 mm walls whose facets take the thickness of the wall does not change, because the floor
stays under 150 mm at every side angle.

Some corners take the floor without needing it. The wall footprint cuts a wall end square where the
mitered corner would lie farther from the corner of the centerlines than twice the thickness of the
thinner wall, and nothing folds at a square end. Between a facet and the host wall this takes two
thicknesses far apart or a shallow side: 30 degrees with 100 mm facet walls on a 316 mm host wall,
45 or 90 degrees with 100 mm on 400 mm, or 15 degrees with 300 mm on 150 mm. The loss can be large. At
15 degrees with 100 mm on 316 mm, one window goes from 473 to 186 mm wide, and others are not drawn
at all. It needs facet walls with a `wallThickness` of their own, which no field in the app sets
today. We accept the loss to keep one rule for every corner.

As for bows, a command refuses a window `width` that reaches into the floor, and a stored window that
is now too wide is narrowed when it is drawn. A facet with less than 50 mm left between its floors
keeps its window setting but draws no window. A box bay 450 mm deep, the depth of its preset, draws
no side windows once its walls and the host wall pass 375 mm. The stored record does not change, so
no schema revision follows. The specification says the same in sections 4.4, 4.5, 11, 14, and 19.

## Note (2026-12-23): a lock button keeps the two sides of a canted bay equal

Section 9.2 of the design specification changed, and this note records why. The inspector of a
canted bay had a link that kept the two side angles equal. It did not cover the side lengths: a
length typed for one side changed that side alone and switched the link off without saying so,
and a tape measure gives lengths, not angles.

The link is now a lock button, "Keep both sides equal", between the fields "Left side" and "Right
side". With the lock on, a length or an angle typed for the left side sets both sides, and the
right side and its angle are read-only. A press then releases the lock and stores nothing. A bay that
stores two angles shows the lock off, and a press gives both sides the angle of the left side in
one undo step. The left side was taken because it is read and typed first. The press changes the
right side, so a status line gives its new length, and a rule can refuse the press, which leaves
the bay as it was. A change of "Measure at" empties the status line, since the length in it was
read at the other face. A change to a box bay or a bow ends a release, so the lock is on again
when the bay is canted once more.

The lock is editor state and is not stored. `sideAngle` and the optional `endSideAngle` of ruling
2 already hold equal and unequal sides, so there is no schema change. A release is lost when the
bay is deselected, and a bay with one stored angle then shows the lock on.

Tests: `editor/elements/bay/bay-inspector-side-lock.test.tsx`,
`editor/elements/bay/bay-inspector-side-lock-status.test.tsx`,
`editor/elements/bay/bay-inspector-side-lock-changes.test.tsx`, and
`editor/elements/bay/bay-inspector-press-refusal.test.tsx`.

## References

- `docs/specs/2026-12-18-bay-and-bow-windows.md`
- `docs/plans/2026-12-18-bay-and-bow-windows.md`
- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, section 10.2
- `docs/specs/2026-06-07-openings-doors-and-windows.md`, sections 2, 4, and 13
- `docs/specs/2026-06-01-vernacular-design.md`, section 2.4
- [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]]
- [[ADR-0263-an-element-kind-carries-its-remove-and-its-translate-and-two-commands-apply-them]]
- [[ADR-0178-schema-version-and-revision]]
- Issues #1542, #790, #1543 to #1550, #688, #687, #364, #80

## Update (2026-12-24): a bay keeps its distance from the end that stays

When the start of the host wall moves, the stored position of the bay changes by the change of the
wall's length, as for a door or a window. Section 5.3 of the bay specification has the same rule. See
[[ADR-0320-an-opening-keeps-its-place-and-a-wall-is-solid-where-it-is-drawn]], rules 1 and 7.

## Update (2026-12-26): a canted or box bay can have a front at an angle to its wall

[[ADR-0300-a-canted-or-box-bay-stores-a-second-depth-and-its-front-stands-at-the-angle-the-two-depths-give]]
adds the optional `endDepth` for issue #1725. It replaces the sentence of ruling 2 that keeps the
front parallel and removes the skewed front from the known limits. It also changes two points of the
note of 2026-12-23 on the lock button. A box bay has the side lengths and the lock too, so only a
change to a bow ends a release. A press gives both sides the depth of the left side as well as its
angle.
