import type { PlanContext, PlanPrimitive, PlanStyle } from '../elements/plan-primitive'
import { leftNormal, shift } from '../geometry/vector'
import type { Point } from '../model/types'
import type { BaySceneNode } from './bay-scene-node'

const HEAD_STYLE: Readonly<PlanStyle> = { stroke: 'hiddenLine', dash: 'hidden' }

function headLine(from: Point, to: Point): PlanPrimitive {
  return {
    shape: 'polyline',
    points: [from, to],
    layer: 'aboveWalls',
    style: HEAD_STYLE,
    staysWithoutRoofLines: true,
  }
}

/** The line from `from` to `to` moved by `distance` along the left normal of that direction. */
function offsetLine(from: Point, to: Point, distance: number): PlanPrimitive {
  const normal = leftNormal(from, to)
  return headLine(shift(from, normal, distance), shift(to, normal, distance))
}

/**
 * On its own floor, a bay that fits with a head height has a dashed line along each face of its
 * host wall over its span. A bay that is set aside has one dashed mark along the wall over its span.
 */
export function bayPlanPrimitives(
  node: BaySceneNode,
  context: PlanContext,
): readonly PlanPrimitive[] {
  if (node.floorId !== context.floorId) return []
  const first = node.outline[0] as Point
  const last = node.outline.at(-1) as Point
  if (!node.fits) return [headLine(first, last)]
  if (node.values.headHeight === undefined) return []
  const half = node.hostThickness / 2
  return [offsetLine(first, last, half), offsetLine(first, last, -half)]
}
