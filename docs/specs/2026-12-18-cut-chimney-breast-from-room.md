# Cut a chimney breast out of its room

Date: 2026-12-18
Status: proposed on 2026-12-18
Issues: #1562 (the cut in the plan and the room area), #1563 (floor and ceiling finishes in 3D),
both under #1275; the acceptance criteria come from #1311
Decision record: ADR-0285, which amends sections 8.2 and 17.1 (question 6) of
`docs/specs/2026-12-04-roofs-and-porches.md`

## 1. Purpose

Without a cut, a chimney stack is drawn over the room it stands in. The room keeps its full area,
the label can sit on top of the stack, and in 3D the floor and ceiling run on under the masonry.
In an old house a chimney breast takes a real piece of the room: a 610 mm stack takes about 0.37
square meters out of every floor it passes through. This spec takes the stack's footprint out of
the room's outline and area, on every floor the stack crosses, and stores nothing new.

## 2. The rule

A room on floor F is cut by every chimney segment that stands on F (one chimney scene node with
`floorId` F, ADR-0254) when both of these hold:

- the segment has height, so its `top` is above its `bottom`. A stack with no height is still drawn
  in the plan, but the 3D view builds no mesh for it, so it cuts nothing;
- its footprint overlaps the room with positive area. A footprint that only touches the room
  along an edge or at a corner does not cut it.

The footprint is the four corners of the chimney node, as the plan draws them. The cut follows the
segments, so it reaches exactly the floors on which the plan draws the stack. When several floors
share an elevation, only the first of them in the floor list gets a segment (spec section 6.6),
and only that floor's rooms are cut.

The cut is derived each time the scene graph is derived. It is never stored. Moving, resizing,
turning, or removing the stack changes the cut through the stack's own command and its own undo
step.

### 2.1 What the cut takes away

The room has three outlines, and each one is cut on its own. The ceiling gets its own cut of
the clear outline, made only by the stacks that end above the ceiling (section 7):

| Region    | Cut from                                                | Read by                                                            |
| --------- | ------------------------------------------------------- | ------------------------------------------------------------------ |
| `plan`    | the centerline outline and the room holes               | the plan fill, the selection and hover outline, and the SVG export |
| `clear`   | the clear outline and the room holes                    | the room area and the label anchor                                 |
| `outer`   | the outer outline (the slab outline) and the room holes | the floor slab and its finish                                      |
| `ceiling` | the clear outline and the room holes                    | the ceiling and its finish                                         |

Each region is a list of pieces. A piece is one outline with its holes. A stack wholly inside a
room makes a hole in each region. A stack that overlaps the edge of a region makes a notch in that
region's outline. A stack that reaches across a room from wall to wall leaves two pieces. The room
stays one room, with one id, one label, and one area, in every case.

A footprint edge that lies within `LENGTH_TOLERANCE_MM` of a room edge counts as lying on it. A
stack set flush against the inner face of a wall therefore makes a clean notch in the `clear`
region, with no sliver of floor between the stack and the wall.

### 2.2 Area

`area` is the area of the `clear` region: the sum of each piece's outline area less its holes.
For a room with no cut this is the clear outline less the room holes. A stack that stands only in the wall band, as an exterior chimney often does, leaves the clear
outline alone and so leaves the area alone. It still notches the `plan` and `outer` regions.

A worked example: a 6000 by 4000 mm room on wall center lines, with 114 mm walls, has a clear area
of 5886 by 3886, which is 22,872,996 square millimeters.

- A 610 by 610 mm stack at the middle of the room leaves 22,500,896.
- The same stack flush against the inner face of the north wall, centered at (3000, 3638), also
  leaves 22,500,896. Its `clear` region has a notch, and its `plan` and `outer` regions have a
  hole, because the stack stops at the wall face, short of the center line.
- The same stack centered on the north wall's center line, at (3000, 4000), takes 610 by 248 from
  the clear outline and leaves 22,721,716.

### 2.3 What is not cut

- Room topology. The planar faces, the room key, the record binding (`roomRecords`), and the
  room's `polygon`, `clearPolygon`, `outerPolygon`, and `holes` stay as the walls derive them. The
  wall sides, the opening sides, the exterior walls, the near-wall fade, the roof cover check, and the
  Roof tool's corner snap all read these fields. The stack snap of #1654 reads the wall faces of the
  wall network, not the room node, so it never sees a cut. A stack must never feed its own notch
  back into a snap.
- Walls. The stack stands against the wall and the wall stays whole. Masonry draws only its
  front faces, so a stack face that lies on a wall face points the other way and does not fight it
  for depth. The harness baselines of section 7 check this.
- Roofs. The stack still passes through the roof, as section 8.2 of the roofs and porches spec
  says.

## 3. The room node

`RoomSceneNode` has one optional field for the cut. A room that no stack cuts has no `cut` key, so every
node, test, and baseline of an uncut room is the same as without the cut.

```ts
/** One piece of a room region: an outline, counterclockwise, with its holes, clockwise. */
interface PlanRegion {
  readonly outline: readonly Point[]
  readonly holes: readonly (readonly Point[])[]
}

/** A room's regions after the chimney footprints on its floor are taken out. */
interface RoomCut {
  readonly plan: readonly PlanRegion[]
  readonly clear: readonly PlanRegion[]
  readonly outer: readonly PlanRegion[]
  readonly ceiling: readonly PlanRegion[]
}

interface RoomSceneNode {
  // ...the other fields, unchanged
  readonly cut?: RoomCut
}
```

An element kind names the footprint it takes out of rooms, and the height of its top, through an
optional kind member, so the scene assembly names no kind (ADR-0257, ADR-0262). The chimney kind is
the first to use it. A fireplace kind can use the same member later, which is the shared footprint
rule #1311 asks for.

## 4. The plan view

- Fill. A cut room fills the pieces of `cut.plan`, holes included, instead of `polygon`. The
  selection outline and the hover outline follow the same pieces.
- Label. The label anchor is the centroid of `polygon` unless the room is cut and
  that point is not inside the `clear` region. Then the anchor is the interior point of the largest
  `clear` piece. The same rule places the label in the plan, in the label layout, in the room
  editor, and in the SVG export.
- Area readout. The label and the inspector read `area`, which is already the cut area. The
  inspector adds no clause for the stack.
- The stack. It is drawn as a filled rectangle in the wall layer, so its outline sits
  on the edge of the room fill.
- Hit testing. The room's hit test is unchanged. The stack's hit priority is above the room's, so a press
  on the stack picks the stack.

## 5. The SVG export

A cut room is written as one `<path>` of the `cut.plan` rings with `fill-rule="evenodd"`. A room
that is not cut stays a `<polygon>`, so existing exports do not change. The label uses the anchor
of section 4 and the cut area. The stack keeps its own layer and its wall poche fill.

## 6. Stacked floors

The rule of section 2 runs on each floor with that floor's segment, so a stack that rises through
three floors cuts a room on each of them, the same way. A floor that shares an elevation with an
earlier floor in the list has no segment, so its rooms are not cut. A floor above the stack's top
has no segment either.

## 7. The 3D view

- Floor. The slab builds one top cap, one base cap, and one set of side faces for each piece of
  `cut.outer`, along its outline and its holes. The side faces keep the 0.1 mm inset of ADR-0150.
  A room that no stack cuts builds as it always has, so the void of an uncut room keeps no side faces. Where the
  stack also stands on the floor below, that segment runs up to this floor's elevation and fills the
  hole that the cut leaves in this floor's slab. Every segment of a stack with height has a bottom
  face that faces down and closes it, because a view of one floor alone or with the underground
  floors hidden does not draw the segment below. The face lies the 0.1 mm inset above the segment's
  base, so a ceiling at the same height wins. On the lowest floor the stack starts at the floor or
  at grade, whichever is lower (section 8.2 of the roofs and porches spec).
- Ceiling. The ceiling builds one cap for each piece of `cut.ceiling`. A stack opens the ceiling
  only when its top on that floor is above the room's own ceiling height, by more than
  `LENGTH_TOLERANCE_MM`. A stack that ends at the
  ceiling or below it leaves the ceiling whole, while the floor under it stays cut.
- Per-room finishes follow the cut caps, so a floor or ceiling finish stops at the stack.
- The live view rebuilds a room when its `cut` changes, because the room node equality
  compares it.
- Baselines. A new harness scene puts one stack in the middle of a room and one flush against
  the inner face of a wall, viewed from inside. Both platform baselines are captured. The existing
  `chimney` scene has a stack in the middle of its room, so its baselines may change and are
  refreshed with review.

## 8. Documents, undo, and the schema

Nothing new is stored. A document saved before the cut opens unchanged and passes
`pnpm schema:check`. The add, move, resize, and remove commands of the stack already make one undo
step each, and the cut follows the stack, so undo restores the outline and the area with no change
to any command.

## 9. Acceptance

| Criterion (#1311)                                                  | Checked by                                     |
| ------------------------------------------------------------------ | ---------------------------------------------- |
| 1. A stack inside a room takes its footprint from the area         | core scene graph tests, the plan label test    |
| 2. A stack against a wall cuts the outline, and the room stays one | core scene graph tests                         |
| 3. Moving or removing the stack restores the outline in one undo   | a core test through `dispatch` and undo        |
| 4. No floor or ceiling finish under the stack                      | engine builder tests and the harness baselines |
| 5. An older document opens unchanged                               | `pnpm schema:check` and the round-trip tests   |
| 6. Each crossed floor is cut the same way                          | core scene graph tests                         |

## 10. Later work

- A fireplace opening in the breast uses the same kind member when the fireplace lands.
- The SVG export writes no holes for an uncut room with holes. That gap is independent of
  the cut and gets its own issue.
- A marquee drawn wholly inside a stack still crosses the room under it. The stack wins the press,
  so this waits until a user hits it.
- A stack that stands across two rooms cuts both. A stack that divides a room into two pieces
  leaves one room. Splitting it into two rooms is a topology change and is not part of this spec.
