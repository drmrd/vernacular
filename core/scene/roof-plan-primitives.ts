import type { PlanContext, PlanPrimitive, PlanStyle } from '../elements/plan-primitive'
import type { Point } from '../model/types'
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
  break: CREASE_STYLE,
  gutter: CREASE_STYLE,
}

const LOWER_ROOF_FILL_STYLE: Readonly<PlanStyle> = { fill: 'surfaceFill' }
const LOWER_ROOF_LINE_STYLE: Readonly<PlanStyle> = { stroke: 'outline' }

function linePrimitives(
  node: RoofSceneNode,
  layer: PlanPrimitive['layer'],
  styleOf: (kind: RoofLineKind) => Readonly<PlanStyle>,
): PlanPrimitive[] {
  return node.lines.map((line) => ({
    shape: 'polyline',
    points: [
      { x: line.from.x, y: line.from.y },
      { x: line.to.x, y: line.to.y },
    ],
    layer,
    style: styleOf(line.kind),
    hidesWithRoofLines: true,
  }))
}

/** A roof below the floor, seen from above: each plane piece and gutter floor filled, and every line solid. */
function lowerRoofPrimitives(node: RoofSceneNode): PlanPrimitive[] {
  const planePieces: readonly (readonly Point[])[] = node.planes.flatMap(({ pieces }) => pieces)
  const gutterFloors = node.gutters.floors.map(({ corners }) => corners)
  const fills: PlanPrimitive[] = [...planePieces, ...gutterFloors].map((corners) => ({
    shape: 'polygon',
    points: corners.map(({ x, y }) => ({ x, y })),
    layer: 'belowRooms',
    style: LOWER_ROOF_FILL_STYLE,
    hidesWithRoofLines: true,
  }))
  return [...fills, ...linePrimitives(node, 'belowRooms', () => LOWER_ROOF_LINE_STYLE)]
}

/**
 * Every roof line of a roof, seen from above: hidden on its host floor, and solid over the filled
 * planes on the floor above.
 */
export function roofPlanPrimitives(
  node: RoofSceneNode,
  context: PlanContext,
): readonly PlanPrimitive[] {
  if (node.floorId === context.floorId)
    return linePrimitives(node, 'aboveWalls', (kind) => STYLE_OF_LINE_KIND[kind])
  if (node.floorAboveId === context.floorId) return lowerRoofPrimitives(node)
  return []
}
