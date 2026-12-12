import type { PlanContext, PlanPrimitive, PlanStyle } from '../elements/plan-primitive'
import type { RoofLineKind } from '../roof/roof-lines'
import type { RoofSceneNode } from './roof-scene-node'

const BOUNDARY_STYLE: Readonly<PlanStyle> = { stroke: 'hiddenLine', dash: 'hidden' }
const CREASE_STYLE: Readonly<PlanStyle> = { stroke: 'lightHiddenLine', dash: 'hidden' }

const STYLE_OF_LINE_KIND: Readonly<Record<RoofLineKind, Readonly<PlanStyle>>> = {
  eave: BOUNDARY_STYLE,
  rake: BOUNDARY_STYLE,
  abutment: BOUNDARY_STYLE,
  ridge: CREASE_STYLE,
  hip: CREASE_STYLE,
  valley: CREASE_STYLE,
}

/** Every roof line of a roof, seen from above on its host floor. */
export function roofPlanPrimitives(
  node: RoofSceneNode,
  context: PlanContext,
): readonly PlanPrimitive[] {
  if (node.floorId !== context.floorId) return []
  return node.lines.map((line) => ({
    shape: 'polyline',
    points: [
      { x: line.from.x, y: line.from.y },
      { x: line.to.x, y: line.to.y },
    ],
    layer: 'aboveWalls',
    style: STYLE_OF_LINE_KIND[line.kind],
  }))
}
