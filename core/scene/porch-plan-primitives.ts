import type { PlanContext, PlanPrimitive } from '../elements/plan-primitive'
import { leftPerp } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PorchSceneNode } from './porch-scene-node'

const ROUND_COLUMN_CORNER_COUNT = 16
const HALF = 2

/** The corners of a square of `width` centered on `center`, one side parallel to `axis`. */
function squareCorners(center: Point, width: number, axis: Point): Point[] {
  const half = width / HALF
  const side = leftPerp(axis)
  const offsets: Point[] = [
    { x: -half, y: -half },
    { x: half, y: -half },
    { x: half, y: half },
    { x: -half, y: half },
  ]
  return offsets.map(({ x: along, y: across }) => ({
    x: center.x + along * axis.x + across * side.x,
    y: center.y + along * axis.y + across * side.y,
  }))
}

/** The corners of a regular polygon inscribed in the circle of `width` diameter at `center`. */
function roundCorners(center: Point, width: number): Point[] {
  const radius = width / HALF
  return Array.from({ length: ROUND_COLUMN_CORNER_COUNT }, (_, index) => {
    const angle = (index * Math.PI * HALF) / ROUND_COLUMN_CORNER_COUNT
    return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) }
  })
}

function deckPrimitives(node: PorchSceneNode): PlanPrimitive[] {
  if (node.deck === undefined) return []
  return [
    {
      shape: 'polygon',
      points: node.deck.outline,
      layer: 'belowWalls',
      style: { fill: 'surfaceFill', stroke: 'outline' },
    },
  ]
}

function pierPrimitives(node: PorchSceneNode): PlanPrimitive[] {
  return node.piers
    .filter((pier) => pier.top > node.levels.deckTop)
    .map((pier) => ({
      shape: 'polygon',
      points: squareCorners(pier.position, pier.width, node.axis),
      layer: 'belowWalls',
      style: { stroke: 'outline' },
    }))
}

function columnPrimitives(node: PorchSceneNode): PlanPrimitive[] {
  return node.columns.map((column) => ({
    shape: 'polygon',
    points:
      column.shape === 'round'
        ? roundCorners(column.position, column.width)
        : squareCorners(column.position, column.width, node.axis),
    layer: 'atWalls',
    style: { fill: 'cutFill', stroke: 'outline' },
  }))
}

/** The deck, the piers that rise above it, and the columns of a porch, on its host floor. */
export function porchPlanPrimitives(
  node: PorchSceneNode,
  context: PlanContext,
): readonly PlanPrimitive[] {
  if (node.floorId !== context.floorId) return []
  return [...deckPrimitives(node), ...pierPrimitives(node), ...columnPrimitives(node)]
}
