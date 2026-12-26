import { cornersOf, nextOf, previousOf, woundByArea } from '../geometry/convex-loop-rules'
import { withoutCornersOnSides } from '../geometry/convex-hull'
import { midpoint, translatePoint } from '../geometry/point'
import { hasInsideCorner, rightAngleLoopFault } from '../geometry/right-angle-loop'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftNormal, shift, subtract } from '../geometry/vector'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point } from '../model/types'
import { porchOutlineCarriedOver } from './porch-outline-carried-over'
import { acceptedPorch, porchRuleRefusal } from './porch-rules'

export interface PorchHandle {
  readonly kind: 'corner' | 'edge'
  /** The edge the handle belongs to; a corner handle sits at the start of its edge. */
  readonly edgeId: string
  readonly point: Point
}

const RECTANGLE_SIDES = 4
const NOWHERE: Point = { x: 0, y: 0 }

/** A side of this length or less is a collapsed side. */
export const COLLAPSED_SIDE_MM = 1

function isRightAngle(before: Point, corner: Point, after: Point): boolean {
  const sideAfter = subtract(after, corner)
  const lengthAfter = Math.hypot(sideAfter.x, sideAfter.y)
  return (
    lengthAfter > LENGTH_TOLERANCE_MM &&
    Math.abs(dot(subtract(corner, before), sideAfter)) <= lengthAfter * LENGTH_TOLERANCE_MM
  )
}

function isRectangle(corners: readonly Point[]): boolean {
  return (
    corners.length === RECTANGLE_SIDES &&
    corners.every((corner, index) =>
      isRightAngle(previousOf(corners, index, corner), corner, nextOf(corners, index, corner)),
    )
  )
}

/** Whether the outline is a rectangle or a right-angled outline with inside corners. */
function isRightAngled(corners: readonly Point[]): boolean {
  return hasInsideCorner(corners)
    ? rightAngleLoopFault(corners) === undefined
    : isRectangle(corners)
}

/**
 * A corner handle at the start of each edge, then an edge handle at the middle of each edge, as the
 * outline is stored. Only a rectangle and a right-angled outline with inside corners have handles.
 */
export function porchHandles({ outline }: Porch): PorchHandle[] {
  const corners = cornersOf(outline)
  if (!isRightAngled(corners)) return []
  const cornerHandles = outline.map(
    ({ id, start }): PorchHandle => ({ kind: 'corner', edgeId: id, point: start }),
  )
  const edgeHandles = outline.map(
    (edge, index): PorchHandle => ({
      kind: 'edge',
      edgeId: edge.id,
      point: midpoint(edge.start, nextOf(outline, index, edge).start),
    }),
  )
  return [...cornerHandles, ...edgeHandles]
}

/**
 * How the edge at `index` moves along its normal to the point. An edge that comes as close as a
 * collapsed side to the far end of a neighbor moves all the way to it, so that nothing is left of
 * that neighbor.
 */
function moveOfEdge(corners: readonly Point[], index: number, point: Point): Point {
  const start = corners[index] ?? point
  const end = nextOf(corners, index, start)
  const normal = leftNormal(start, end)
  const distanceTo = (other: Point): number => dot(subtract(other, start), normal)
  const moved = distanceTo(point)
  const collapse = [previousOf(corners, index, start), nextOf(corners, index + 1, end)]
    .map(distanceTo)
    .find((farEnd) => Math.abs(farEnd - moved) <= COLLAPSED_SIDE_MM)
  return shift(NOWHERE, normal, collapse ?? moved)
}

/** The corners with each of the edges moved along its normal to the point. */
function withEdgesMoved(
  corners: readonly Point[],
  edges: readonly number[],
  point: Point,
): Point[] {
  return edges.reduce<Point[]>(
    (moved, index) => {
      const move = moveOfEdge(corners, index, point)
      return moved.map((corner, at) =>
        at === index || at === (index + 1) % corners.length ? translatePoint(corner, move) : corner,
      )
    },
    [...corners],
  )
}

/** Whether every side runs the way it ran before, or has no length left. */
function sidesHold(before: readonly Point[], after: readonly Point[]): boolean {
  return before.every((corner, index) => {
    const start = after[index] ?? corner
    const sideAfter = subtract(nextOf(after, index, start), start)
    const hasLength = Math.hypot(sideAfter.x, sideAfter.y) > LENGTH_TOLERANCE_MM
    return !hasLength || dot(subtract(nextOf(before, index, corner), corner), sideAfter) > 0
  })
}

/**
 * The outline without the sides that have no length left. The edges on either side of such a side
 * that now lie in line become one, so the arm that they bounded is gone.
 */
function withoutFoldedArms(outline: readonly PorchEdge[]): PorchEdge[] | undefined {
  const { edges } = woundByArea(outline)
  const corners = withoutCornersOnSides(cornersOf(edges), LENGTH_TOLERANCE_MM)
  if (corners.length === outline.length) return [...outline]
  return corners.length < RECTANGLE_SIDES ? undefined : porchOutlineCarriedOver(edges, corners)
}

/**
 * The outline as the handle at the point leaves it, before an arm with no length left is taken out
 * and before any porch rule is asked. It is undefined when a side would flip, when the handle names
 * no edge, and for an outline with no handles.
 */
export function movedOutline(
  porch: Porch,
  handle: Pick<PorchHandle, 'kind' | 'edgeId'>,
  point: Point,
): PorchEdge[] | undefined {
  const corners = cornersOf(porch.outline)
  const index = porch.outline.findIndex((edge) => edge.id === handle.edgeId)
  if (index < 0 || !isRightAngled(corners)) return undefined
  const edgeBefore = (index + corners.length - 1) % corners.length
  const moved = withEdgesMoved(
    corners,
    handle.kind === 'corner' ? [edgeBefore, index] : [index],
    point,
  )
  if (!sidesHold(corners, moved)) return undefined
  return porch.outline.map((edge, at) => ({ ...edge, start: moved[at] ?? edge.start }))
}

/**
 * The outline with the handle moved to the point, its corners still square. An edge handle moves
 * its edge along its normal, and a corner handle moves the two edges that meet there. Edges keep
 * their ids and kinds. An arm whose end comes in line with the edges beside it is gone, and the
 * edges in line become one. It is undefined when a side would flip, when the handle names no edge,
 * for an outline with no handles, and when the porch rules refuse what becomes of an outline with
 * inside corners. The result for a rectangle is a rectangle, which the caller checks.
 */
export function porchResized(
  porch: Porch,
  handle: Pick<PorchHandle, 'kind' | 'edgeId'>,
  point: Point,
): PorchEdge[] | undefined {
  const moved = movedOutline(porch, handle, point)
  const outline = moved && withoutFoldedArms(moved)
  const isRefused =
    outline !== undefined &&
    hasInsideCorner(cornersOf(porch.outline)) &&
    acceptedPorch({ ...porch, outline, steps: [] }) === undefined
  return isRefused ? undefined : outline
}

/**
 * The sentence of the first porch rule that refuses the outline with the handle at the point, its
 * steps aside. It is about the outline as it was dragged, not about what is left once a thin arm is
 * taken out. It is undefined when the rules allow the outline and when `movedOutline` gives none.
 */
export function porchResizeRefusal(
  porch: Porch,
  handle: Pick<PorchHandle, 'kind' | 'edgeId'>,
  point: Point,
): string | undefined {
  const outline = movedOutline(porch, handle, point)
  return outline && porchRuleRefusal({ ...porch, outline, steps: [] })
}
