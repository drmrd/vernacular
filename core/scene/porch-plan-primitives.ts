import type { PlanContext, PlanPrimitive } from '../elements/plan-primitive'
import { rectangleOutline, regularPolygonOutline } from '../geometry/turned-outlines'
import type { Point } from '../model/types'
import {
  porchRailingPrimitives,
  porchRoofPrimitives,
  porchStepPrimitives,
} from './porch-plan-lines'
import type { PorchSceneNode } from './porch-scene-node'

const ROUND_COLUMN_CORNER_COUNT = 16

/** The corners of a square of `width` centered on `center`, one side parallel to `axis`. */
function squareCorners(center: Point, width: number, axis: Point): Point[] {
  return rectangleOutline(center, axis, { along: width, across: width })
}

/** The corners of a regular polygon inscribed in the circle of `width` diameter at `center`. */
function roundCorners(center: Point, width: number): Point[] {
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

/** The deck, piers, columns, railing, steps, and roof lines of a porch, on its host floor. */
export function porchPlanPrimitives(
  node: PorchSceneNode,
  context: PlanContext,
): readonly PlanPrimitive[] {
  if (node.floorId !== context.floorId) return []
  return [
    ...deckPrimitives(node),
    ...pierPrimitives(node),
    ...columnPrimitives(node),
    ...porchRailingPrimitives(node),
    ...porchStepPrimitives(node),
    ...porchRoofPrimitives(node, context),
  ]
}
