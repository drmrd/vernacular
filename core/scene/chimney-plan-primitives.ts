import type { PlanContext, PlanPrimitive } from '../elements/plan-primitive'
import type { ChimneySceneNode } from './chimney-scene-node'

/** The footprint of a stack segment, drawn on the floor the segment belongs to. */
export function chimneyPlanPrimitives(
  node: ChimneySceneNode,
  context: PlanContext,
): readonly PlanPrimitive[] {
  if (node.floorId !== context.floorId) return []
  return [
    {
      shape: 'polygon',
      points: node.corners,
      layer: 'atWalls',
      style: { fill: 'cutFill', stroke: 'outline' },
    },
  ]
}
