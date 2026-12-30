---
slug: decisions/ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses
title: 'ADR-0254: A chimney stack is derived as one segment for each floor it crosses'
type: decision
tags: [chimneys, model, schema, derived-geometry, commands, export, public-beta]
related:
  [
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0222-public-beta-scope-of-stairs-and-the-cutaway,
    decisions/ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity,
    decisions/ADR-0246-porches-and-chimney-stacks-join-the-public-beta,
    decisions/ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor,
    decisions/ADR-0329-where-doors-open-stacks-end-and-names-follow-their-walls,
  ]
sourceFiles:
  [
    docs/plans/2026-12-05-chimney-stacks-across-floors.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/specs/2026-06-10-vernacular-floor-plan-format.md,
    core/model/types.ts,
    core/chimney/chimney-extent.ts,
    core/chimney/chimney-segments.ts,
    core/scene/chimney-scene-node.ts,
    core/commands/handlers/chimney-commands.ts,
    core/commands/handlers/project-command-handlers.ts,
    core/export/svg/svg-plan-primitives.ts,
  ]
status: current
updated: 2026-12-26
---

# ADR-0254: A chimney stack is derived as one segment for each floor it crosses

## Status

Accepted. The plan is `docs/plans/2026-12-05-chimney-stacks-across-floors.md`, and the owner ruled
on its six open decisions before pull request 1 was dispatched. This record lands with that pull
request, which holds the model, the commands, the scene derivation, and the plan export. The plan
view, the SVG export, and the 3D view now draw chimney stacks. The tool comes later and waits for
#688 and #689, as ADR-0246 says, so this record does not amend ADR-0246. It does close one of the open points that ADR-0246 lists, chimneys
and room area (decision 8), so five of those six questions remain open.

Note, 2026-12-17: the Chimney tool is built. One press places a stack on the active floor, and the
tool stays armed ([[ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor]]).

Note, 2026-12-18: a stack now cuts its footprint out of the rooms it overlaps on each floor it
crosses, which reverses the ruling here that it takes no room area
([[ADR-0285-a-chimney-stack-cuts-its-footprint-out-of-the-rooms-on-each-floor-it-crosses]]).

Note, 2026-12-24: the handler that refuses to remove a floor under a stack (decision 5) now stands in
`core/commands/handlers/project-command-handlers.ts`.

Note, 2026-12-26: decision 2 covered a stack on the lowest floor only. A stack that stands outside the
house now also goes down to grade when a basement lies under its base floor
([[ADR-0329-where-doors-open-stacks-end-and-names-follow-their-walls]], decisions 3 to 5).

## Context

ADR-0245 stores a stack as a rectangle at the root of the project, with a base floor and a height
above the roof. The plan filters scene nodes by floor, the 3D view builds one group for each floor
at its elevation, and the level cut of ADR-0222 hides whole floor groups. A stack belongs to
several floors at once. The roof height query exists in `core/roof/`, and the scene assembly does
not pass it to the chimney derivation yet.

The design left several points open: where a basement stack starts, what the measured height
includes, what "no roof" means in numbers, what a floor removal does to a stack based on that
floor, which schema revision the field takes, whether a stack takes room area, and how large a new
stack is.

## Decision

1. **One scene node for each floor the stack crosses.** Each node carries heights relative to its
   floor, as the design requires of every scene node. A stack crosses its base floor and every
   floor above it whose elevation is below the stack's top. The segments follow floor elevation
   order, not the order of the floor list. Of the floors above the base that share one elevation,
   only the first in the project's floor list gets a segment. A segment ends at the elevation of
   the next crossed floor, and the last one ends at the stack's top.
2. **The bottom is the base floor's elevation.** When the base floor is the lowest floor, the
   bottom is the lower of that floor's elevation and grade. A stack on a raised first floor still
   reaches the ground, and a stack on a basement floor starts in the basement. This amends
   section 8.2 of the design, which read "starts at grade". Read that way, a basement stack would
   have been missing from the basement plan.
3. **`heightAboveRoof` runs to the top of the cap.** The top uses the highest roof height over the
   four corners and the center. With no roof over any of those five points, the top is measured
   from the highest wall top in the building, the largest `elevation + defaultCeilingHeight` of any
   floor. The cap is the top of the last segment, the smaller of 75 mm and the segment height, and
   it overhangs the shaft by 40 mm on each side. A segment of zero height has no cap. When the top
   would fall at or below the bottom, the top equals the bottom, so the stack stays in the plan and
   the 3D view builds no mesh for it.
4. **The roof height is a query the caller passes in.** The scene assembly supplies it, so
   `core/chimney/` does not import the roof derivation. Until the assembly passes the real query,
   it passes one that finds no roof, so every stack takes the no-roof rule of decision 3.
5. **A floor removal is refused while a stack stands on the floor.** `project/remove-floor` fails
   with "Cannot remove this floor: a chimney stack stands on it. Move the stack to another floor
   or remove the stack first." and changes nothing, and the undo and redo stacks stay as they were. A
   user can still replace parts of a floor, but cannot delete the floor under a stack. The
   dispatcher wraps the failure in its own generic message and keeps this sentence as the cause,
   and tests pin the sentence in full.
6. **`Project.chimneys` is optional and takes revision 4 of schema version 18**, with no migration
   step (ADR-0178). Revision 3 is the roofs field. An empty list is written as an absent key, so
   adding and then removing a stack leaves the document as it was. The remove command deletes the
   key when the last stack goes, and the encoder drops an empty list that a document arrives with,
   so a writer never stores `"chimneys": []`.
7. **Selection and picking address the stack,** as `chimney:<chimneyId>`, not a segment. The paint
   key of a stack is the same string.
8. **A stack takes no room area for now.** The plan draws it over the rooms, and it cuts none.
   Issue #1311, in the public beta, tracks a chimney breast that cuts the room.
9. **A new stack is 610 mm wide, 610 mm deep, and 914 mm above the roof,** for every period, until
   the period presets are checked against sources.
10. **The scene derivation skips a stack whose base floor is missing.** A document can arrive with
    one. The stack gets no nodes, and the rest of the scene derives as usual instead of failing.
11. **The exported plan draws each stack in its own layer,** with the plan's wall poche fill and
    wall-ink outline. The stack's corners count toward the drawing bounds, so a stack that sticks
    out past the walls is not cut off. The PNG and PDF exports draw from the same SVG.

## Alternatives considered

- **One node for the whole stack, with world heights.** Every per-floor filter and the level cut
  would need a special case, and the plan would have to ask each node which floors it crosses.
- **A stored top height.** It would go stale when the roof pitch changes, which is the reason
  ADR-0245 derives it.
- **Moving the stack to the nearest floor when its base floor is removed.** This was built and then
  replaced. A silent move changes the bottom of the stack without the user noticing, and one undo
  has to restore two things that the user did not ask to change together.
- **Removing the stack with its base floor.** A user who deletes a basement would lose the
  chimney without being told.
- **Starting a basement stack at grade,** as design section 8.2 read. The stack would be missing
  from the basement plan.
- **Wiring the views before #688 and #689.** The wiring would be done twice, and this record
  would have had to amend ADR-0246.

## Consequences

- A stack on three floors is three nodes and three meshes, and each mesh hides with its floor. The
  3D view of one floor shows that floor's part of the stack. The joint between two segments lies in
  a floor plane and shows only as an edge line.
- A user who wants to delete a floor under a stack has to move or delete the stack first. The
  message says so.
- A stack under no roof is valid, and gets a notice once roofs are wired into the views. The roof
  input joins the memo key at that point.
- An older build, at revision 3 or below, reads a revision 4 file tolerantly, keeps the `chimneys`
  array, and writes it back.

## References

- `docs/plans/2026-12-05-chimney-stacks-across-floors.md`: the plan and its cycles.
- `docs/specs/2026-12-04-roofs-and-porches.md`, sections 4.3, 4.4, 5, 6.5, 6.6, 8.2, and 12.
- `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, section 4.1: the Chimney entry.
- [[ADR-0178-schema-version-and-revision]]
- [[ADR-0179-domain-rules-in-command-handlers]]
- [[ADR-0222-public-beta-scope-of-stairs-and-the-cutaway]]
- [[ADR-0245-roofs-are-authored-convex-bodies-and-a-porch-is-one-parametric-entity]]
- [[ADR-0246-porches-and-chimney-stacks-join-the-public-beta]]
- Issues #1275, #1034, #688, #689, #1272, #1311.
