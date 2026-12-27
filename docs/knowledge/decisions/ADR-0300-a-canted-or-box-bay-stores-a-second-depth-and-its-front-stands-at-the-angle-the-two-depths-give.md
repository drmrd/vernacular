---
slug: decisions/ADR-0300-a-canted-or-box-bay-stores-a-second-depth-and-its-front-stands-at-the-angle-the-two-depths-give
title: 'ADR-0300: A canted or box bay stores a second depth, and its front stands at the angle the two depths give'
type: decision
tags: [bay-windows, walls, derived-geometry, schema, inspector, measures]
related:
  [
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings,
    decisions/ADR-0286-an-edge-courtyard-leaves-its-garden-walls-bare-and-the-roof-tool-draws-an-outline-by-its-corners,
    decisions/ADR-0306-paint-keeps-its-place-on-a-bay-when-the-bay-type-changes,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-skew-the-front-of-a-bay.md,
    docs/specs/2026-12-18-bay-and-bow-windows.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
    core/model/bay.ts,
    core/bay/bay-facets.ts,
    core/bay/bay-face-measures.ts,
    core/bay/bay-depth-solve.ts,
    core/bay/bay-from-face-measure.ts,
    core/bay/bay-from-typed-measure.ts,
    core/bay/bay-with-equal-sides.ts,
    core/bay/bay-rules.ts,
    core/bay/bay-side-ends.ts,
    core/bay/convert-bay-type.ts,
    core/commands/handlers/bay-commands.ts,
    editor/elements/bay/bay-size-fields.tsx,
    editor/elements/bay/use-bay-side-lock.ts,
  ]
status: current
updated: 2026-12-27
---

# ADR-0300: A canted or box bay stores a second depth, and its front stands at the angle the two depths give

## Status

Accepted on 24 December 2026 as the design for issue #1725, with the plan
`docs/plans/2026-12-24-skew-the-front-of-a-bay.md`. The owner has not ruled on the choices below.
Each one is the default that the plan builds, and the section "Defaults taken without a ruling"
lists the ones that a later ruling is most likely to change.

This record replaces one sentence of ruling 2 of ADR-0280, "The front stays parallel to the host
wall", and closes the known limit of that record that names a skewed front as follow-up work.

## Context

A bay stores a width, one depth, and side angles (ADR-0280, ruling 2). The front is always
parallel to the host wall, so the two sides of a box bay always have the same length. Old houses
are seldom that square. A person who measures the two sides of a bay with a tape often gets
lengths that differ by an inch, and today the plan can hold only one of them. The other length,
the room area, and the roof over the bay are then all a little wrong.

Four facts of the code shape the design. Each was checked on the branch on 24 December 2026.

1. One function lays out the corners of a bay, in `core/bay/bay-facets.ts`. The facet walls, the
   window openings, the room, the plan symbol, the SVG export, and the 3D walls all come from
   those corners. In a trial that changed only that function, the room area, the facet wall
   nodes, the window widths, and the exported plan of a box bay with depths of 600 and 625 mm all
   followed with no other change.
2. The 3D engine never reads the shape of a bay. The head band over a bay is a band of the host
   wall across the open stretch. The facet walls reach the engine as wall nodes.
3. The roof over a bay is a roof that the user draws by its corners (ADR-0286). A four-corner
   outline around a skewed box bay gives a hip roof today.
4. The inspector shows and takes lengths at the outer or the inner face of the walls (ADR-0280,
   ruling 16). Two functions in `core/bay/` convert between stored centerline values and those
   lengths. Both assume a parallel front.

Another change in progress cuts wall tops to the roof (#1342) and edits the wall builder and the
head band in the engine. A design that needs no engine change does not collide with it.

## Decision

1. **A canted or a box bay may store `endDepth`.** It is a number of millimeters, optional, beside
   `endSideAngle`. When it is present, `depth` is the depth at the side nearer the start of the
   host wall and `endDepth` is the depth at the side nearer its end. When it is absent, both sides
   have `depth` and the front is parallel, as before. A bow ignores the field.

2. **The corners follow from the two depths.** With width `w`, side angles `as` and `ae`, and
   depths `ds` and `de`, the corners along and out from the host wall centerline are
   `(-w/2, 0)`, `(-w/2 + ds / tan(as), ds)`, `(w/2 - de / tan(ae), de)`, and `(w/2, 0)`. A box has
   sides at 90 degrees, so its front corners stand straight out from the ends of the width. A
   side angle keeps its meaning: the angle between that side and the host wall. The front is the
   line between the two front corners. Its run along the wall is `w - ds / tan(as) - de / tan(ae)`,
   its length is the distance between its corners, and its angle to the wall is
   `atan((de - ds) / run)`. The angle is derived and never stored.

3. **Only the corner function learns the skew.** The expansion into walls and openings, the room
   derivation, the plan symbol, the export, and the engine keep their code. The head band and the
   3D walls follow the wall nodes. A roof over the bay is drawn by its corners as before, and it
   does not move when the bay changes later, which is the existing behavior of a drawn roof.

4. **A measure at a face is read from the true corners at that face.** The outline of the bay at
   a face is the centerline outline with each side and the front moved by half the facet wall
   thickness and the base moved to the host wall face. That outline is again a bay of the same
   family: a width, two depths, and the same two angles. Each side depth at a face runs from the
   host wall face to the front corner at that face. The miter at a front corner uses the real
   turn there, `as - skew` at the start and `ae + skew` at the end, so the clear span of a facet
   window and the jamb rule keep matching the drawn wall. The inspector reads one more pair of
   numbers, the two side depths, and its `Depth` is the greater of them.

5. **A typed measure reads back as typed, and the two depth readings stay unless one of them was
   typed.** This holds for the width, the front, a side length, a side angle, and a side depth, at
   either face. The stored width and angles change as they do today. The two stored depths are
   then solved together so that both depths read what they should at the chosen face. A typed
   `Depth` moves both depths by the same amount and keeps their difference. A side length typed on
   a box bay is the depth of that side. A bay that stores one depth takes the code path of today
   for every measure that existed before, and gets a second depth only when a measure for one side
   is typed.

6. **The rules cover the second depth.** Each depth is at least 150 mm. A typed `Depth` moves
   both sides, so it can be deep enough and still leave the other side too shallow. When only one
   side falls short, the message names it as the left or the right side, as the inspector does:
   "The right side of the bay must be at least 150 mm deep". When both fall short, the message of
   a bay with one depth stays. The front is at least 300 mm by its real length, and a front whose sides cross is still
   refused. Two rules are new. The front stands within 30 degrees of the line of the host wall.
   Each side turns at least 15 degrees at its front corner, which is the turn that the least side
   angle gives a parallel front today. The second rule also keeps a side and the front from
   falling into one line, where the miter has no corner. Both messages on the front belong to the
   existing rule name `bay/front` and those on a side to `bay/depth`, so no rule name is added. A
   bay that breaks more than one rule is told of its side angles before its depths, because an angle
   typed at a face can move the stored depths too.

7. **The lock covers the depths, and a box bay gets it.** A box bay shows "Left side" and "Right
   side" with the "Keep both sides equal" button between them, as a canted bay does. With the
   lock on, the left side sets both. A bay that stores a second angle or a second depth shows the
   lock off. A press then gives the right side the angle and the depth of the left side, as read
   at the chosen face, in one undo step, with the status line that the press has today. The
   status line speaks only when the press changed something that a field can show: the two angles
   differ by more than the angle tolerance of 1e-8 radians, or the two depth readings differ by
   more than the length tolerance of 0.001 mm. Two solved depths, or two angles solved from a
   typed side length, can show the same number and still differ in their last digits. A press
   over such a pair says nothing. A canted bay with the lock off also shows "Left side depth" and
   "Right side depth" below its two angle fields. The lock stays editor state and is not stored.

8. **The command and the type change carry the field.** `floor/set-bay` takes `endDepth`, and
   `null` removes it, like the other optional values. A change between a canted bay and a box bay
   keeps both depths as they read at the chosen face, the way decision 5 keeps them for a typed
   measure. The reading at a side depends on its angle, which the type sets, so on thick walls the
   stored depths move by a few millimeters. The command carries the face. A command that names no
   face keeps the readings at the outer face, and a bay whose wall is gone keeps its stored depths.
   A bay with one depth keeps its stored depth, which reads the same at every side angle. A change
   to a bow keeps one depth, the greater of the two, because that is
   the number the `Depth` field showed. A bow can carry an `endDepth` that it ignores, from a file
   or from the command. A change from a bow, to any type, keeps its `depth` and drops that field
   without reading it. A box or canted bay made from such a bow would otherwise get a skew that
   nobody saw on the bow.

9. **The schema change is a revision.** `endDepth` is an optional field with no default, so it is
   revision 13 of schema version 19 by ADR-0178, with no migration. A file saved without the field
   opens unchanged and is saved without it. The same revision adds the materials of a porch deck
   and of its flights (ADR-0302), the box gutter of a porch edge (ADR-0307), and the cheek walls of
   a flight (ADR-0311). The number is named in few places, because it changes if another revision
   is released first.

## Defaults taken without a ruling

- The second value is a depth, not an angle and not a length of the front (decision 1).
- `Depth` on a bay with two depths is the greater one and moves both (decisions 4 and 5).
- The limit of 30 degrees and the least turn of 15 degrees (decision 6).
- A canted bay shows its two side depths only with the lock off (decision 7).
- A bow takes the greater depth on a type change (decision 8).

## Alternatives considered

- **A stored skew angle.** It reads well in a formula, but nobody measures it. A tape gives the
  two side lengths, and an angle of under one degree typed by hand would carry rounding into both.
- **Stored corner points.** ADR-0280 turned this down for the whole bay: a resize would have to
  move points in step, and nothing would hold the width or the depth. The same reasons hold here.
- **A stored front length next to one depth.** The front length and the two depths depend on each
  other through the angles, so one front length can match two shapes on a canted bay.
- **A pair `startDepth` and `endDepth` in place of `depth`.** It names the two sides evenly, but
  it changes a required field, so every saved file would need a migration and a new schema
  version. `depth` with an optional `endDepth` follows `sideAngle` with `endSideAngle`.
- **Dropping `endDepth` when it equals `depth`.** The stored value would then change on its own
  after an edit, and the lock would close without a press. A second angle equal to the first is
  kept today, and the depth follows that.
- **The skew built in the engine.** The engine would have to learn what a bay is. It reads wall
  nodes today, and the change to the wall builder in #1342 would collide with it.

## Consequences

- The plan, the room area, the export, the 3D view, and a roof drawn over the bay all agree with
  two measured side lengths. The room of a box bay 1800 mm wide with depths of 600 and 625 mm
  gains 1,010,613 mm² over the house without the bay.
- The readings at a face stop being a constant offset from the stored values when the front is
  skewed. A stored depth of 600 with an end depth of 625 reads 598.97 and 626.05 at the outer face
  of a 150 mm wall. The inspector shows and takes face lengths only, so the user does not see the difference.
- A build that knows only revision 12 opens a file with `endDepth` by the rule of ADR-0178 for a
  higher revision. It draws the front parallel at `depth`.
- The specification of bays (sections 4.1, 4.3, 9.2, 16, and 18) and the file format
  specification (section 4.1 and the bay entry) change with the code, in the plan's last step.
- The engine, the roof code, and the facet paint code are not touched.
- The inspector of a box bay has two status lines: the one of the lock, and the one under the Type
  field that says how many facets lost their paint (ADR-0306).

## Known limits and follow-ups

- A bow keeps equal facets and one depth.
- The spoken summary of a bay gives one depth, the greater one.
- A roof drawn over a bay keeps its corners when the bay is edited later. The user draws it again.
- No scene picture of a skewed bay is added to the scene harness. An engine test pins the 3D
  walls and the head band over a skewed bay, and the plan lists the picture as optional work.
- No handle in the plan drags a side depth. The inspector is the only way to set it.
- A bay at a corner of the house and a bay whose host wall is curved stay out of scope, as in
  ADR-0280.

## References

- `docs/plans/2026-12-24-skew-the-front-of-a-bay.md`
- `docs/specs/2026-12-18-bay-and-bow-windows.md`, sections 4.1, 4.3, 9.2, and 16
- `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, section 4.1
- ADR-0280, rulings 2 and 16, and its note of 23 December 2026 on the lock button
- ADR-0178, for the revision
- Issue #1725
