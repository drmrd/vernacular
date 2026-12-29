import {
  distance,
  dot,
  LENGTH_TOLERANCE_MM,
  leftNormal,
  leftPerp,
  midpoint,
  pointOnSegment,
  ringEdges,
  subtract,
  unit,
  type CeilingPoint,
  type FinishRegionPart,
  type PlanEdge,
  type Point,
} from '../../core'
import { straightAcross, type CeilingPlan, type CeilingWall } from './ceiling-plan'
import type { ShapeContext, StartingShape } from './finish-area-shapes'

const BORDER_DEPTH_MM = 450
const PANEL_INSET_MM = 600
/** A room too narrow for the inset has the panel in the middle third of its width. */
const NARROW_ROOM_PARTS = 3

/** A line straight across the room from the middle of its first wall. */
function dividingLine({ walls }: CeilingPlan): FinishRegionPart[] {
  const [first] = walls
  const across = first && straightAcross(first, walls)
  if (first === undefined || across === undefined) return []
  const { edge, point } = across
  const fromMiddle = subtract(point, midpoint(edge.from, edge.to))
  const walkedMm = dot(fromMiddle, unit(subtract(edge.to, edge.from)))
  const mm = edge.face.side === 'left' ? walkedMm : 0 - walkedMm
  const from: CeilingPoint = { ...first.face, along: { from: 'center', mm: 0 } }
  const to: CeilingPoint = { ...edge.face, along: { from: 'center', mm } }
  return [{ kind: 'ceiling-side', lines: [{ from, to }] }]
}

/** How far into the room the edge reaches that is across from the middle of another one. In a room of
 *  three walls that is the height of the triangle. */
function widthsAcross(edge: PlanEdge, edges: readonly PlanEdge[]): number[] {
  const across = straightAcross(edge, edges)?.edge
  const intoRoom = leftNormal(edge.from, edge.to)
  const depthOf = (point: Point): number => dot(subtract(point, edge.from), intoRoom)
  return across ? [Math.max(depthOf(across.from), depthOf(across.to))] : []
}

function insetOfPanel(edges: readonly PlanEdge[]): number {
  const widths = edges.flatMap((edge) => widthsAcross(edge, edges))
  return Math.min(PANEL_INSET_MM, ...widths.map((widthMm) => widthMm / NARROW_ROOM_PARTS))
}

function wallAlong({ from, to }: PlanEdge, walls: readonly CeilingWall[]): CeilingWall | undefined {
  return walls.find((wall) =>
    [from, to].every((end) => pointOnSegment(end, wall.from, wall.to, LENGTH_TOLERANCE_MM)),
  )
}

/** The corner of the panel beside the corner of the room between two edges. */
function panelCorner(
  [before, after]: readonly [PlanEdge, PlanEdge],
  walls: readonly CeilingWall[],
  inMm: number,
): CeilingPoint[] {
  const corner = after.from
  if (pointOnSegment(corner, before.from, after.to, LENGTH_TOLERANCE_MM)) return []
  const toNext = unit(subtract(after.to, corner))
  const toPrevious = unit(subtract(before.from, corner))
  // The inset over the tangent of half the angle: below zero where the corner stands into the room.
  const alongMm = (inMm * (1 + dot(toNext, toPrevious))) / dot(leftPerp(toNext), toPrevious)
  // An edge that is the end of a thicker wall lies on no face, and then the other edge has one.
  const next = wallAlong(after, walls)
  const wall = next ?? wallAlong(before, walls)
  if (wall === undefined) return []
  const from = (wall.face.side === 'left') === (wall === next) ? 'start' : 'end'
  const mm = distance(wall === next ? wall.from : wall.to, corner) + alongMm
  return [{ ...wall.face, along: { from, mm }, inMm }]
}

/** The outline of the room, moved in from its walls. */
function panel({ outline, walls }: CeilingPlan): FinishRegionPart[] {
  const edges = ringEdges(outline)
  const inMm = insetOfPanel(edges)
  const corners = edges.flatMap((after, index) =>
    panelCorner([edges.at(index - 1) ?? after, after], walls, inMm),
  )
  return [{ kind: 'ceiling-outline', corners }]
}

const onCeiling =
  (partsOn: (ceiling: CeilingPlan) => FinishRegionPart[]) =>
  ({ ceiling }: ShapeContext): FinishRegionPart[] =>
    ceiling ? partsOn(ceiling) : []

export const ROOM_CEILING_SHAPES: readonly StartingShape[] = [
  {
    id: 'border',
    label: 'Border',
    description: 'A strip of one depth along every wall.',
    parts: () => [{ kind: 'ceiling-band', run: { kind: 'all' }, depthMm: BORDER_DEPTH_MM }],
  },
  {
    id: 'divide-ceiling',
    label: 'Divide the ceiling',
    description: 'The ceiling on one side of a line straight across from one wall.',
    parts: onCeiling(dividingLine),
  },
  {
    id: 'panel',
    label: 'Panel',
    description: 'The outline of the room, moved in from the walls.',
    parts: onCeiling(panel),
  },
]
