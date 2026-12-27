import { interiorRowPoints } from '../geometry/interior-point'
import type { PlanBounds } from '../geometry/plan-bounds'
import { boundsInsidePolygon, polygonCrossesBounds } from '../geometry/plan-hit'
import type { PlanRegion } from '../geometry/region-difference'
import type { Point } from '../model/types'
import { roomFloor, roomInteriorPoint, roomLabelAnchor } from './room-label-anchor'
import type { RoomSceneNode } from './scene-graph'

/** Whether the box lies wholly on one piece of a floor, clear of its holes. */
export function boxOnFloor(box: PlanBounds, floor: readonly PlanRegion[]): boolean {
  return floor.some(
    ({ outline, holes }) =>
      boundsInsidePolygon(box, outline) && !holes.some((hole) => polygonCrossesBounds(hole, box)),
  )
}

export interface RoomLabelLines {
  /** The number of lines of the whole label. */
  readonly count: number
  /** How many of them show when the label stands at this place of the plan. */
  readonly shownAt: (place: Point) => number
}

/** The points of the plan where the label of a room may stand, the preferred ones first. */
function* labelPlaces(room: RoomSceneNode, anchor: Point): Generator<Point> {
  yield anchor
  yield roomInteriorPoint(room) ?? anchor
  yield* roomFloor(room).flatMap(({ outline, holes }) => interiorRowPoints(outline, holes))
}

/**
 * The place on the floor of the room that shows the most lines: the label anchor on a tie, then the
 * first one found. Shows none, at the anchor, when no place holds a line.
 */
export function placeRoomLabel(
  room: RoomSceneNode,
  lines: RoomLabelLines,
): { place: Point; shown: number } {
  const anchor = roomLabelAnchor(room)
  let fullest = { place: anchor, shown: 0 }
  for (const place of labelPlaces(room, anchor)) {
    const shown = lines.shownAt(place)
    if (shown > fullest.shown) fullest = { place, shown }
    if (fullest.shown === lines.count) break
  }
  return fullest
}
