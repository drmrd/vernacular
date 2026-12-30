import {
  dot,
  LENGTH_TOLERANCE_MM,
  leftNormal,
  lineIntersection,
  midpoint,
  outlineProblem,
  pointOnSegment,
  ringEdges,
  shift,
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
/** A panel that bounds no area is tried again at two thirds of its inset. */
const INSET_DIVISOR_PER_TRY = 1.5
const PANEL_TRIES = 6
const FEWEST_SIDES = 3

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

/** A side of the panel: an edge of the room, and the same line moved into the room. */
interface PanelSide {
  edge: PlanEdge
  line: PlanEdge
}

function sideOfPanel(edge: PlanEdge, inMm: number): PanelSide {
  const { from, to } = edge
  const intoRoom = leftNormal(from, to)
  return { edge, line: { from: shift(from, intoRoom, inMm), to: shift(to, intoRoom, inMm) } }
}

const directionOf = ({ from, to }: PlanEdge): Point => unit(subtract(to, from))

/** Where the lines of two sides cross. Sides in one direction do not. */
const crossingOf = ({ line: one }: PanelSide, { line: other }: PanelSide): Point | null =>
  lineIntersection(one.from, directionOf(one), other.from, directionOf(other))

/** The length of a side between its neighbors, below zero where they meet in front of it. */
function lengthBetween(side: PanelSide, before: PanelSide, after: PanelSide): number {
  const from = crossingOf(before, side) ?? side.line.from
  const to = crossingOf(side, after) ?? side.line.to
  return dot(subtract(to, from), directionOf(side.line))
}

/** The sides without those that a short edge in a sharp corner has no room for. */
function sidesWithRoom(sides: readonly PanelSide[]): readonly PanelSide[] {
  const lengths = sides.map((side, index) => {
    const before = sides.at(index - 1) as PanelSide
    const after = sides.at(index + 1 - sides.length) as PanelSide
    return lengthBetween(side, before, after)
  })
  const shortest = Math.min(...lengths)
  const hasShortEdge = shortest <= 0 && sides.length > FEWEST_SIDES
  return hasShortEdge
    ? sidesWithRoom(sides.filter((_, index) => lengths[index] !== shortest))
    : sides
}

/** A corner as the panel stores it, and its place in the plan. */
interface PanelCorner {
  stored: CeilingPoint
  place: Point
}

/** The corner of the panel between two of its sides, measured along the wall of one of them. */
function panelCorner(
  before: PanelSide,
  after: PanelSide,
  { walls, inMm }: { walls: readonly CeilingWall[]; inMm: number },
): PanelCorner[] {
  const place = crossingOf(before, after)
  const corner = after.edge.from
  const isStraight = pointOnSegment(corner, before.edge.from, after.edge.to, LENGTH_TOLERANCE_MM)
  // An edge that is the end of a thicker wall lies on no face, and then the other edge has one.
  const next = wallAlong(after.edge, walls)
  const wall = next ?? wallAlong(before.edge, walls)
  if (place === null || isStraight || wall === undefined) return []
  const from = (wall.face.side === 'left') === (wall === next) ? 'start' : 'end'
  const [near, far] = wall === next ? [wall.from, wall.to] : [wall.to, wall.from]
  const mm = dot(subtract(place, near), unit(subtract(far, near)))
  return [{ stored: { ...wall.face, along: { from, mm }, inMm }, place }]
}

function cornersOfPanel({ outline, walls }: CeilingPlan, inMm: number): PanelCorner[] {
  const sides = sidesWithRoom(ringEdges(outline).map((edge) => sideOfPanel(edge, inMm)))
  return sides.flatMap((after, index) =>
    panelCorner(sides.at(index - 1) as PanelSide, after, { walls, inMm }),
  )
}

/** The outline of the room, moved in from its walls as far as it fits. None where no try fits. */
function panel(ceiling: CeilingPlan): FinishRegionPart[] {
  const firstInsetMm = insetOfPanel(ringEdges(ceiling.outline))
  for (let failedTries = 0; failedTries < PANEL_TRIES; failedTries += 1) {
    const corners = cornersOfPanel(ceiling, firstInsetMm / INSET_DIVISOR_PER_TRY ** failedTries)
    if (outlineProblem(corners.map(({ place }) => place)) === undefined) {
      return [{ kind: 'ceiling-outline', corners: corners.map(({ stored }) => stored) }]
    }
  }
  return []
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
