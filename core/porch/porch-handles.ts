import { midpoint } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftPerp, shift, subtract, unit } from '../geometry/vector'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point } from '../model/types'

export interface PorchHandle {
  readonly kind: 'corner' | 'edge'
  /** The edge the handle belongs to; a corner handle sits at the start of its edge. */
  readonly edgeId: string
  readonly point: Point
}

const SIDES = 4
const NEXT = 1
const OPPOSITE = 2
const PREVIOUS = 3
const NOWHERE: Point = { x: 0, y: 0 }

/** A side of this length or less is a collapsed side, so a resize that leaves one is refused. */
const COLLAPSED_SIDE_MM = 1

/** The corner `offset` places after the one at `index` along the stored outline. */
function cornerAt(corners: readonly Point[], index: number, offset: number): Point {
  // The wrap-around index is in bounds; the ?? only satisfies noUncheckedIndexedAccess.
  return corners[(index + offset) % SIDES] ?? NOWHERE
}

function rightAngleAt(corners: readonly Point[], index: number): boolean {
  const corner = cornerAt(corners, index, 0)
  const sideAfter = subtract(cornerAt(corners, index, NEXT), corner)
  const sideBefore = subtract(corner, cornerAt(corners, index, PREVIOUS))
  const lengthAfter = Math.hypot(sideAfter.x, sideAfter.y)
  return (
    lengthAfter > LENGTH_TOLERANCE_MM &&
    Math.abs(dot(sideBefore, sideAfter)) <= lengthAfter * LENGTH_TOLERANCE_MM
  )
}

/** The corners as stored when the outline is a rectangle. */
function rectangleCorners(porch: Porch): Point[] | undefined {
  const corners = porch.outline.map((edge) => edge.start)
  const isRectangle =
    corners.length === SIDES && corners.every((_corner, index) => rightAngleAt(corners, index))
  return isRectangle ? corners : undefined
}

/**
 * Four corner handles at the starts of the edges, then four edge handles at their middles, as the
 * outline is stored. An outline that is not a rectangle has none.
 */
export function porchHandles(porch: Porch): PorchHandle[] {
  const corners = rectangleCorners(porch) ?? []
  const cornerHandles = corners.map(
    (point, index): PorchHandle => ({ kind: 'corner', edgeId: edgeIdAt(porch, index), point }),
  )
  const edgeHandles = corners.map(
    (corner, index): PorchHandle => ({
      kind: 'edge',
      edgeId: edgeIdAt(porch, index),
      point: midpoint(corner, cornerAt(corners, index, NEXT)),
    }),
  )
  return [...cornerHandles, ...edgeHandles]
}

function edgeIdAt(porch: Porch, index: number): string {
  return porch.outline[index]?.id ?? ''
}

/** Whether a side measured from `before` to `after` keeps its direction and stays long enough. */
function sideHolds(before: number, after: number): boolean {
  return before * after > 0 && Math.abs(after) > COLLAPSED_SIDE_MM
}

/** The edge at `index` moved along its normal to the point, the opposite edge held. */
function edgeMoved(corners: readonly Point[], index: number, point: Point): Point[] | undefined {
  const start = cornerAt(corners, index, 0)
  const normal = leftPerp(unit(subtract(cornerAt(corners, index, NEXT), start)))
  const depth = dot(subtract(cornerAt(corners, index, PREVIOUS), start), normal)
  const moved = dot(subtract(point, start), normal)
  if (!sideHolds(depth, depth - moved)) return undefined
  return corners.map((corner, at) =>
    at === index || at === (index + NEXT) % SIDES ? shift(corner, normal, moved) : corner,
  )
}

/** The corner at `index` moved to the point, the opposite corner held, in the rectangle's axes. */
function cornerMoved(corners: readonly Point[], index: number, point: Point): Point[] | undefined {
  const corner = cornerAt(corners, index, 0)
  const held = cornerAt(corners, index, OPPOSITE)
  const along = unit(subtract(cornerAt(corners, index, NEXT), corner))
  const across = unit(subtract(corner, cornerAt(corners, index, PREVIOUS)))
  const [before, after] = [subtract(corner, held), subtract(point, held)]
  const reach = { x: dot(after, along), y: dot(after, across) }
  if (!sideHolds(dot(before, along), reach.x) || !sideHolds(dot(before, across), reach.y)) {
    return undefined
  }
  return corners.map((existing, at) => {
    if (at === index) return point
    if (at === (index + NEXT) % SIDES) return shift(held, across, reach.y)
    if (at === (index + PREVIOUS) % SIDES) return shift(held, along, reach.x)
    return existing
  })
}

/**
 * The outline with the handle moved to the point, still a rectangle with the same edges, whose
 * kinds and every other field stay. It is undefined when a side would flip or reach 1 mm, when
 * the handle names no edge, and when the outline is not a rectangle.
 */
export function porchResized(
  porch: Porch,
  handle: Pick<PorchHandle, 'kind' | 'edgeId'>,
  point: Point,
): PorchEdge[] | undefined {
  const corners = rectangleCorners(porch)
  const index = porch.outline.findIndex((edge) => edge.id === handle.edgeId)
  const move = handle.kind === 'corner' ? cornerMoved : edgeMoved
  const moved = corners && index >= 0 ? move(corners, index, point) : undefined
  return moved && porch.outline.map((edge, at) => ({ ...edge, start: cornerAt(moved, at, 0) }))
}
