---
slug: decisions/ADR-0323-how-porch-arms-bay-windows-chimney-stacks-and-eave-boxes-behave-at-their-limits
title: 'ADR-0323: How porch arms, bay windows, chimney stacks, and eave boxes behave at their limits'
type: decision
tags: [porches, bays, chimneys, roofs, derived-geometry, editor, inspector, snapping]
related:
  [
    decisions/ADR-0150-slab-side-face-inset-off-shared-centerline,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0256-a-roof-footprint-is-the-intersection-of-the-outset-half-planes,
    decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle,
    decisions/ADR-0269-a-gable-end-notice-names-the-wall-by-the-compass-side-it-faces,
    decisions/ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings,
    decisions/ADR-0281-a-porch-outline-may-have-inside-corners-and-its-roof-is-one-body-for-each-maximal-rectangle,
    decisions/ADR-0288-a-new-chimney-stack-snaps-flush-to-a-wall-face-and-r-turns-it-square-to-its-room,
    decisions/ADR-0291-a-box-gutter-is-a-lined-trough-set-into-the-top-of-a-roof-along-an-eave-edge,
    decisions/ADR-0320-an-opening-keeps-its-place-and-a-wall-is-solid-where-it-is-drawn,
    decisions/ADR-0322-how-the-3d-view-draws-gable-walls-upper-porches-rigged-models-and-its-camera,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-correct-porches-bays-and-chimneys.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/specs/2026-12-11-porch-views.md,
    docs/specs/2026-12-18-bay-and-bow-windows.md,
    docs/specs/2026-12-18-l-shaped-and-wrap-around-porches.md,
    core/porch/porch-arm.ts,
    core/porch/starting-porch.ts,
    core/porch/starting-roof-edges.ts,
    core/bay/bay-default-glazing.ts,
    core/bay/bay-from-face-measure.ts,
    core/bay/bay-window-rules.ts,
    core/chimney/chimney-turn.ts,
    core/chimney/chimney-wall-snap.ts,
    core/chimney/chimney-corner-pose.ts,
    core/chimney/wall-face-lines.ts,
    core/roof/gable-wall-miter.ts,
    core/roof/gable-wall-parts.ts,
    core/roof/eave-ends-behind-faces.ts,
    core/roof/joined-roof-eaves.ts,
    core/roof/roof-eave-ends.ts,
    core/roof/roof-eaves.ts,
    core/roof/roof-notices.ts,
    editor/elements/bay/bay-window-position.ts,
    editor/elements/porch/use-porch-arm-tool.ts,
    engine/scene/roof-gable-builder.ts,
    engine/scene/roof-gutter-inset.ts,
  ]
status: current
updated: 2026-12-25
---

# ADR-0323: How porch arms, bay windows, chimney stacks, and eave boxes behave at their limits

## Status

Accepted. The project owner has not ruled on any of these decisions. Each one is a default and can
change.

## Context

Fourteen defects of porches, bays, chimneys, and roof edges were confirmed on 24 December 2026.
Each part works in the plain case and fails at an edge of its range: a porch that stands at an
angle, a bow on a thick wall, a stack in a sharp corner, an eave that its neighbors cut off. Some of
these cases had no written rule. Others had a rule that covered less than it should. Three of them
are open issues (#1298, #1637, #1738).

No correction changes the plan file.

## Decision

### Porches

1. **An arm runs in the directions of its porch.** An arm that is not square to the porch can never
   give a right-angled outline, so the rectangle of "Add arm" always takes the direction of the
   porch's longest side. The wall face under a corner sets where the corner is and no longer sets
   the direction. The corners also snap to the outline of the porch. A first corner on it says "Arm
   corner set on an edge of the porch".
2. **An arm that misses the porch says so at any angle.** Core refuses such a rectangle with "An arm
   must touch the porch", whatever its direction.
3. **An arm on a shed porch gives the roof edges that drawing the same outline gives.** A porch
   reads as a shed when an open edge that meets the house has a gable. If the user had changed the
   kind of an edge from the starting one, that edge keeps it when it stays on its line, and also
   when the arm moves it outward. Every other open edge takes the kind that a new shed porch with
   this outline would have. In such an outline all open edges under one roof slope get
   the same kind: where one of them ends against the house, all of them are gables. A bay on the
   middle of a porch end therefore leaves a gable on each side of it. A kind that the user chose
   also goes to every open edge under the same slope. If a roof body would have no eave after that,
   or one slope would have two kinds, each edge that the arm leaves keeps its kind. If that outline
   has the same fault, all edges take the starting kinds. Hip porches and porches with a front
   gable keep the rule they have: an edge that survives keeps its kind.

### Bays

4. **A bow that no size can match is refused.** The inspector types lengths at a wall face and
   solves for the stored size. When the solved bow reads more than 1 mm away from the typed length,
   the field says "No bow window on this wall can have that size" and the bay stays as it was.
5. **A window that no longer fits can still be edited.** The window rules are judged as the bay
   rules are: a change is refused when it breaks a rule that the window kept, or breaks one further.
   A window that is too wide for its facet may get another height, type, or sill, or be made
   narrower in steps.
6. **The position field reads the window that is drawn.** The stored width and offset stay, so a
   wider bay brings the window back. A typed position sets the offset of the drawn window. The
   field refuses a position that the drawn window cannot take, also when the stored offset is already
   too large, so an accepted position always reads back as typed. When nothing is drawn, the field is
   blank and refuses every position.
7. **A bay of an unknown type can be selected.** The layout already treats it as a canted bay, so
   the inspector does too. A side with no stored angle stands square to the wall and shows 90
   degrees. The type list shows the stored id as its current entry. Commands that need the type
   still refuse it.
8. **The facet picker never names a facet that is gone.** When the count drops, the picker shows
   the last facet that is left.

### Chimneys

9. **A stack snaps to the walls as drawn.** The tool reads the network of the floor with its bays.
   The faces of the facets catch the stack, the open stretch of the host wall does not, and the R
   key takes its stops from the room with the bay in it.
10. **In a sharp corner the stack moves out until it fits.** Below 90 degrees the far side of the
    stack would stand inside the other wall. The stack moves along its own face by its depth divided
    by the tangent of the angle, less where the other wall is too short to be in the way. A default
    stack of 610 by 610 mm in a 60 degree corner has its center 657 mm from the corner, measured
    along the face. This also holds when the pointer is past the snap radius of the corner: a stack
    that would reach into the other wall moves to the same place, and one that is already clear
    stays opposite the pointer. It also stays there, even within the snap radius, when the whole
    straight wall is shorter than the distance from the corner to the center of the moved stack. The
    angle is the one on the open side of the walls. From 90 degrees up nothing changes, and so a
    stack outside a sharp corner of the house stays where it was.

### Roof edges

11. **An eave box is closed wherever the roof stops.** Each side of the soffit gets an upright face
    up to the roof surface when it lies on the outset line of a gable or an abutting edge, or on the
    plate line beyond the ends of the wall. The eave line keeps its fascia, and a hip that two eaves
    share stays open inside the box. A truncated eave keeps its level soffit at the usual height,
    has no fascia, and is closed at its sides. This settles the design question of #1298.
    Where roofs join, another body cuts such a face along its bottom edge, at the height halfway up
    its lower upright side. A part on the side of the other body goes too when that body covers the
    full height of the face near both ends of the part, because it then closes the box there or has
    replaced it. Where it covers only the lower part of the face, as when a lower wing is flush with
    a gable wall, or where its roof slopes across the face below the top edge, the cut leaves the
    face, because the box is open above the other body. After the cut, an `end` gives up each part
    where a fascia or a return that another body keeps lies on it, facing the same way. The rest of
    the end stays, so no
    spot is closed by both. The cut also leaves the face where the other body has its
    own such face on the same line, facing the same way, and the two share some height without being
    the same face. This happens when two roofs with slightly different plates or pitches stop on one
    rake line. Both faces stay there and overlap for part of their height, because neither covers the
    whole opening alone. The part past a house corner stays, and the part against the house wall
    goes, at any angle of the building. Two bodies of one porch can have the same face at an outer
    corner. The body that comes first in the pass order then keeps it whole, although the roof of
    the other one covers it. This replaces the rule for eave ends in ruling 1 of ADR-0267, which kept or
    dropped each face whole by the middle of its quad.
12. **Two gable walls that meet at a corner are mitered.** This happens on the high side of a shed
    with a gable on the next edge. The faces of the two walls end where they cross. Where the faces
    cross farther from the crossing of the center lines than the miter limit of plan walls, the
    walls below end square where their center lines cross. That limit is four times the larger half
    thickness, and four times the smaller one where the walls turn by less than 45 degrees
    (`MITER_LIMIT`; ADR-0320, rule 8). The gable walls then end square at that same point, which is
    not the corner of the outline when the walls stand inside it. This holds only where the two
    walls below join there. Where they do not join, or where no wall stands below, the gable walls
    end square at the corner of the outline: the center lines of nearly parallel walls can cross
    meters away from it. The roof slope cuts the tops of both walls (ADR-0322), so the tops meet on
    the miter at one height. Each wall stays a closed solid there, and the two end faces touch where
    nobody sees them. The bottoms may differ, because another roof can raise one wall. The lower
    wall's end face then shows below the raised wall, and only under that other roof. Touching faces
    are safe here. The end faces have the `junction` surface role, which is opaque and front-side.
    Only one of the two faces the camera, and the outer faces of the walls cover both where they
    touch. Nothing fades or cuts a gable wall, and nothing draws this role double-sided. The slab
    sides of ADR-0150 are different: a cutaway, a low camera, a see-through floor finish, or a
    highlight can draw both of them.
13. **The back of a gutter lining stands 1 mm inside the trough.** The front and the ends already
    did. When the gutter is as wide as the overhang, the back lies in the plane of the house wall
    and the two faces fight. The rule is the same for every width.

### Notices

14. **A gable wall that shares its line with another does not raise the notice.** Two bodies of
    one floor whose gables stand on one line and face one way draw one wall between them, and the
    upper part of it starts above the plate by design. The notice stays for a gable that comes out
    of another roof. It also stays where a roof without a gable on that line gives the same bottom,
    whatever the order of the roofs.
15. **The porch inspector says when the ground hides the deck.** Until now it spoke only of steps
    without risers. The notice now stands in the deck fields of any porch whose deck is at or below
    the ground: "The deck is at or below the ground, so the ground hides it. Lower the ground level in
    the Site settings." With steps it adds "The steps have no risers."

## Alternatives considered

- **Turn the arm to the wall face it touches.** This is what the tool did. It works only where the
  face runs with the porch, and there it gives the same result as decision 1.
- **Give every edge of a shed porch its starting kind when an arm is added.** Simpler, but it
  drops a kind that the user chose for an edge the arm does not touch.
- **Store the nearest bow that can be built.** The field would then show a length nobody typed. The
  other bay fields refuse, and so does this one.
- **Move the soffit of a truncated eave up to the roof edge.** The soffit would step at the corner
  where it meets the next eave.
- **Raise the ground floor of a new project so that a porch deck shows.** On a flat site the levels
  of the building should change and not the ground (#1637). Today nothing is drawn below a raised
  ground floor except the floor band of its rooms, so the house would float. That part of #1637
  waits for a foundation.

## Consequences

- `chimneyTurnStops` and `wallFaceLines` take a floor and not a list of walls.
- Existing projects draw a few more faces: the ends of eave boxes at walls and at truncated eaves.
  Scene pictures with such an eave change.
- Two gable walls that start at different heights are now mitered. Scene pictures with such a
  corner change.
- A porch that got the wrong roof edges from an earlier arm keeps them. They are stored values, and
  the roof side buttons of the porch inspector can change them.
- A stack placed just past the snap radius of a corner of 90 degrees or more can still reach into
  the next wall. So can a stack on a wall too short to hold it: beside a sharp corner it stays
  opposite the pointer, where it can stand inside the other wall. A wall that is only just long
  enough for the center of the moved stack leaves the far half of the stack past its end.
- A stack finds a corner at the end of its straight wall, also where a wall on the far side splits
  that wall close to the corner. Pieces within about 1 degree of the face behind the stack count as
  one straight wall, so a joint that is a millimeter off the line is not a corner. The stack stays
  flush with the piece it stands against.
- The move out of a sharp corner follows the other wall through every piece that is joined to it,
  also where a piece lies a little off the line or the wall bends, until the wall is past the far
  side of the stack. The walk ends earlier where the wall turns by more than about 50 degrees from
  its direction at the corner, where it changes thickness, or where a third wall joins it on the
  side of the stack. It also ends at a later piece that rises less than about 10 degrees from the
  stack's own face, or that comes back toward it. The stack can still reach into what comes after.
  Both limits on the angle keep a stack in the corner of a closet that is too shallow for it: the
  turn limit where the side of the closet is steep, and the rise limit where the side slants by 50
  degrees or less. Without them the stack would follow the front wall to the far end of the closet.
