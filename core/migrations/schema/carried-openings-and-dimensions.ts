import { distance } from '../../geometry/point'
import type { Dimension, Floor, Opening, Point, Wall } from '../../model/types'

/** The count of the junction migration report that carrying openings adds to. */
interface ClampTally {
  openingsClamped: number
}

/** A wall end the junction migration moved, and whether the move set its wall to no length. */
interface EndMove {
  readonly from: Point
  readonly to: Point
  readonly setToNoLength: boolean
}

/**
 * Openings keep the plan point of their centers and dimension points on a moved end move with it.
 * A floor without a list of openings or dimensions keeps that field as it is.
 */
export function carryOpeningsAndDimensions(floor: Floor, walls: Wall[], tally: ClampTally): Floor {
  const moves = movedEnds(floor.walls, walls)
  const carryPoint = (point: Point): Point =>
    moves.find(({ from }) => from.x === point.x && from.y === point.y)?.to ?? point
  const carryDimension = (dimension: Dimension): Dimension => {
    const start = carryPoint(dimension.start)
    const end = carryPoint(dimension.end)
    return start === dimension.start && end === dimension.end
      ? dimension
      : { ...dimension, start, end }
  }
  return {
    ...floor,
    walls,
    ...(Array.isArray(floor.openings) && {
      openings: floor.openings.map((opening) => carryOpening(opening, { floor, walls }, tally)),
    }),
    ...(Array.isArray(floor.dimensions) && { dimensions: floor.dimensions.map(carryDimension) }),
  }
}

/**
 * The ends that moved, junction moves first, so a point where a junction end and the end of a
 * wall set to no length meet follows the junction whatever the order of the wall list.
 */
function movedEnds(before: readonly Wall[], after: readonly Wall[]): EndMove[] {
  const moves = before.flatMap((wall, index) => {
    const moved = after[index] ?? wall
    const setToNoLength = distance(moved.start, moved.end) === 0
    return [
      { from: wall.start, to: moved.start, setToNoLength },
      { from: wall.end, to: moved.end, setToNoLength },
    ].filter(({ from, to }) => from !== to)
  })
  return [
    ...moves.filter((move) => !move.setToNoLength),
    ...moves.filter((move) => move.setToNoLength),
  ]
}

/**
 * The opening's center keeps its plan point, projected onto the new wall line. An opening that
 * fit its wall is clamped so that it ends at a wall end it would reach past, or centered when the
 * wall became too short for it; one that already reached past an end keeps its center, except
 * that its position does not go below 0. A wall set to no length, or a position, width, or wall
 * that is not finite, leaves the opening as it is.
 */
function carryOpening(
  opening: Opening,
  { floor, walls }: { readonly floor: Floor; readonly walls: readonly Wall[] },
  tally: ClampTally,
): Opening {
  const index = floor.walls.findIndex((wall) => wall.id === opening.hostWallId)
  const before = floor.walls[index]
  const after = walls[index]
  if (before === undefined || after === undefined || before === after) return opening
  const length = distance(after.start, after.end)
  if (length === 0) return opening
  const carried = carriedPosition(opening.position, before, after)
  if (![carried, opening.width].every(Number.isFinite)) return opening
  const halfWidth = opening.width / 2
  const beforeLength = distance(before.start, before.end)
  if (opening.position < halfWidth || opening.position + halfWidth > beforeLength) {
    return keptPastEnd(opening, carried, tally)
  }
  if (opening.width > length) {
    tally.openingsClamped += 1
    return { ...opening, position: length / 2 }
  }
  const position = Math.min(Math.max(carried, halfWidth), length - halfWidth)
  if (position !== carried) tally.openingsClamped += 1
  return { ...opening, position }
}

/** An opening that already reached past an end keeps its center, floored at position 0. */
function keptPastEnd(opening: Opening, carried: number, tally: ClampTally): Opening {
  const position = Math.max(carried, 0)
  if (position !== carried) tally.openingsClamped += 1
  return { ...opening, position }
}

/** The distance from the new start to the plan point at `position` along the old wall. */
function carriedPosition(position: number, before: Wall, after: Wall): number {
  const along = position / distance(before.start, before.end)
  const center = {
    x: before.start.x + along * (before.end.x - before.start.x),
    y: before.start.y + along * (before.end.y - before.start.y),
  }
  return (
    ((center.x - after.start.x) * (after.end.x - after.start.x) +
      (center.y - after.start.y) * (after.end.y - after.start.y)) /
    distance(after.start, after.end)
  )
}
