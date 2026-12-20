---
slug: decisions/ADR-0277-a-room-purpose-can-mark-a-room-open-to-the-sky-and-cover-this-story-leaves-it-open
title: 'ADR-0277: A room purpose can mark a room open to the sky, and "Cover this story" leaves it open'
type: decision
tags: [roofs, rooms, registries, public-beta]
related:
  [
    decisions/ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces,
    decisions/ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle,
    decisions/ADR-0006-registry-pattern,
    decisions/ADR-0038-openings-doors-and-windows,
  ]
sourceFiles:
  [
    docs/plans/2026-12-17-leave-courtyards-open.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    core/registries/room-purposes.ts,
    core/geometry/maximal-rectangles.ts,
    core/roof/cover-story.ts,
    core/roof/floor-story-cover.ts,
  ]
status: current
updated: 2026-12-17
---

# ADR-0277: A room purpose can mark a room open to the sky, and "Cover this story" leaves it open

> Amended by [[ADR-0286-an-edge-courtyard-leaves-its-garden-walls-bare-and-the-roof-tool-draws-an-outline-by-its-corners]]
> (proposed) on 2026-12-18. An edge court no longer refuses the story: the cover drops each
> rectangle that roofs no covered room, so the house is roofed and the garden walls stay bare.

## Status

Current. Built for issue #1602, part of #1034. It extends the cover of
[[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]
and the `floorStoryCover` function of
[[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]],
and each of them now carries a dated note that points here.

## Context

A walled court derives as a room of its own, and the room around it keeps an `outerPolygon` that
fills the hull of the story. "Cover this story" read only those outer polygons, so it saw no court
and gave the story one hip roof over everything, court included.

A closet inside a larger room derives in the same way: a room with a ring of walls inside another
room's outer polygon. Geometry alone cannot tell a court that stays open from a closet that gets a
roof. The distinction has to come from something the owner says about the room, and the room's
purpose is the place the project already stores that.

## Decision

1. **The purpose carries the flag.** `RoomPurpose` gains `openToSky?: true`. The registry gains two
   entries that set it, `courtyard` ("Courtyard") and `light-well` ("Light Well"). They sit in a new
   group just before the catch-all, so "Other" stays last in the picker.
2. **Registry version 2.** The addition is backward compatible, because no saved project names the
   new ids, and ADR-0038 set the precedent of bumping the version for such an addition. No
   migration is needed.
3. **One reader of the flag.** `isOpenToSkyPurpose(purposeId)` in `core/registries/room-purposes.ts`
   answers from the built-in registry. An absent or unknown id is not open.
4. **The purpose reaches the cover through `recordId`.** `floorStoryCover` finds each room's record
   by `room.recordId` in `project.roomRecords`, as the room inspector does. `Room` and the record
   merge are unchanged.
5. **The open area is the open room's `clearPolygon`**, the court-side faces of its walls. Every
   room's `outerPolygon`, the open room's own included, stays in the covered polygons. Where the
   court's walls are shared with the rooms around it, those rooms stop at the center line of the
   walls, and only the court room's own outer polygon covers the band from the center line to the
   court-side face. Dropping it would leave half of each court wall without a roof.
6. **Holes in the maximal rectangles.** `maximalRectangles(polygons, tolerance, holes = [])` marks a
   grid cell only when its middle lies in a polygon and in no hole. The corners of a hole add grid
   lines and its sides must be square to the frame, so a slanted court gives `[]`. Only the polygons
   set the frame angle.
7. **An open area sends the story to the rectangle path.** `storyCover` takes a third parameter,
   `openAreas`, and first drops those that are degenerate faces within `OUTLINE_TOLERANCE_MM`.
   If any remain, it skips the single hull body and builds one hip body for each maximal rectangle,
   with those areas as holes. `coverStoryRoofs` takes the same third parameter, so the two functions
   still agree. Both default to no open areas, so every existing caller is unchanged.
8. **A sliver body refuses the story.** After the open areas are cut out, a rectangle narrower than
   `MINIMUM_COVER_STORY_SIDE_MM` (300 mm) that the wider rectangles do not cover makes the cover
   refuse with `short-side`. An open area on the edge of the story, such as a walled yard whose far
   wall is a garden wall, leaves a strip one wall thick, and the rule refuses it. The same rule
   refuses a story with no court at all when one room is narrower than 300 mm and no wider
   rectangle covers it, as a narrow connector room is. Two rooms offset along a shared wall still
   get one body for each rectangle. The roof does not cover the house and leave the garden wall
   bare. The result is a notice instead of a wrong roof.

## Consequences

- A user who tags a walled court as Courtyard or Light Well gets one hip body for each rectangle
  around it and nothing over the court. A closet, an untagged room, or any other purpose inside a
  larger room is still roofed over with it.
- No schema change and no new command. Purpose stays the stored `RoomOverride.purpose` id. The
  room-purpose registry moves to version 2 with no migration.
- The rectangle search now snaps its frame rotation to an exact quarter turn when the frame angle is
  within `ANGLE_TOLERANCE_RAD` of one, which removes float noise from right-angle stories drawn with
  a vertical first side. Other angles use the plain cosine and sine.
- An edge court is refused with `short-side`. When the garden walls are 300 mm thick or more, an
  edge court still gets thin bodies over the walls, and that limit belongs to #1658.
- A room nested inside an open room, such as a well house in a court, is left open with it.
- The 3D view draws no ceiling over a Courtyard or Light Well. The derived plan room and its scene
  node carry `openToSky`, so the roof cover and the room builder read one flag.
- The daylight field already has `DaylightRoom.openToSky`. When #1535 builds its rooms from the
  floor plan, it should set that field from `isOpenToSkyPurpose` of the room's record purpose, so
  both readers share one attribute.

## References

- Plan: `docs/plans/2026-12-17-leave-courtyards-open.md`.
- Spec: `docs/specs/2026-12-04-roofs-and-porches.md`, the "Cover this story" paragraphs of the roof
  section.
- [[ADR-0267-roof-bodies-join-in-one-pass-and-a-right-angle-story-gets-one-hip-body-for-each-rectangle]]:
  one hip body for each maximal rectangle.
- [[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]:
  the button and `floorStoryCover`.
- [[ADR-0006-registry-pattern]]: the registry pattern.
- [[ADR-0038-openings-doors-and-windows]]: the precedent for a version bump on an additive change.
