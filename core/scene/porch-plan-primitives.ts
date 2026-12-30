import type { PlanContext, PlanPrimitive } from '../elements/plan-primitive'
import { regularPolygonOutline, squareOutline } from '../geometry/turned-outlines'
import type { Point } from '../model/types'
import {
  porchRailingPrimitives,
  porchRoofPrimitives,
  porchStepPrimitives,
} from './porch-plan-lines'
import type { PorchSceneNode } from './porch-scene-node'

const ROUND_COLUMN_CORNER_COUNT = 16

/** The corners of a regular polygon inscribed in the circle of `width` diameter at `center`. */
function roundOutline(center: Point, width: number): Point[] {
  return regularPolygonOutline(center, width / 2, ROUND_COLUMN_CORNER_COUNT)
}

function deckPrimitives(node: PorchSceneNode): PlanPrimitive[] {
  if (node.deck === undefined) return []
  return [
    {
      shape: 'polygon',
      points: node.deck.outline,
      layer: 'belowWalls',
      style: { fill: 'surfaceFill', stroke: 'outline' },
      finish: node.surfaces.floor,
    },
  ]
}

function pierPrimitives(node: PorchSceneNode): PlanPrimitive[] {
  return node.piers
    .filter((pier) => pier.top > node.levels.deckTop)
    .map((pier) => ({
      shape: 'polygon',
      points: squareOutline(pier.position, pier.width, node.axis),
      layer: 'belowWalls',
      style: { stroke: 'outline' },
    }))
}

function columnPrimitives(node: PorchSceneNode): PlanPrimitive[] {
  return node.columns.map((column) => ({
    shape: 'polygon',
    points:
      column.shape === 'round'
        ? roundOutline(column.position, column.width)
        : squareOutline(column.position, column.width, node.axis),
    layer: 'atWalls',
    style: { fill: 'cutFill', stroke: 'outline' },
  }))
}

/**
 * The deck, piers, columns, railing, steps, and roof lines of a porch, on its host floor; on any
 * other floor, only what its roof draws there.
 */
export function porchPlanPrimitives(
  node: PorchSceneNode,
  context: PlanContext,
): readonly PlanPrimitive[] {
  if (node.floorId !== context.floorId) return porchRoofPrimitives(node, context)
  return [
    ...deckPrimitives(node),
    ...pierPrimitives(node),
    ...columnPrimitives(node),
    ...porchRailingPrimitives(node),
    ...porchStepPrimitives(node),
    ...porchRoofPrimitives(node, context),
  ]
}
