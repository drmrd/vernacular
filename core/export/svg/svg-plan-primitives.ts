import type { ElementKindRegistry } from '../../elements/element-kind'
import {
  planPrimitivesInLayer,
  type PlacedPlanPrimitive,
  type PlanLayer,
  type PlanPrimitive,
} from '../../elements/plan-primitive'
import { elementPlanPrimitives } from '../../scene/element-plan-primitives'
import type { SceneGraph } from '../../scene/scene-graph'
import { svgGroup, svgPolygon, svgPolyline } from './svg-document'
import {
  SVG_HIDDEN_LINE_DASH_MM,
  SVG_PLAN_INK_COLOR,
  SVG_PLAN_LAYER_STROKE_WIDTH_MM,
} from './svg-plan-palette'
import type { SvgView } from './svg-view'

const LAYER_GROUP_NAME: Readonly<Record<PlanLayer, string>> = {
  belowRooms: 'elements-below-rooms',
  belowWalls: 'elements-below-walls',
  atWalls: 'elements-at-walls',
  aboveWalls: 'elements-above-walls',
  annotation: 'elements-annotation',
}

/* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
function strokeAttributes(primitive: PlanPrimitive): Record<string, string | number | undefined> {
  const { stroke, dash } = primitive.style
  return {
    stroke: stroke && SVG_PLAN_INK_COLOR[stroke],
    'stroke-width': stroke && SVG_PLAN_LAYER_STROKE_WIDTH_MM[primitive.layer],
    'stroke-dasharray': dash && SVG_HIDDEN_LINE_DASH_MM.join(' '),
  }
}

function shapeAttributes(
  { nodeId, primitive }: PlacedPlanPrimitive,
  fill: string,
): Record<string, string | number | undefined> {
  return { fill, ...strokeAttributes(primitive), 'data-node-id': nodeId }
}
/* eslint-enable @typescript-eslint/naming-convention */

function renderPlacedPrimitive(placed: PlacedPlanPrimitive, view: SvgView): string {
  const { primitive } = placed
  const points = primitive.points.map(view.project)
  if (primitive.shape === 'polyline') {
    return svgPolyline(points, shapeAttributes(placed, 'none'))
  }
  const { fill } = primitive.style
  return svgPolygon(points, shapeAttributes(placed, fill ? SVG_PLAN_INK_COLOR[fill] : 'none'))
}

/** The group of one layer, or an empty list when the layer has no primitive. */
export function renderPlanPrimitiveLayer(
  placed: readonly PlacedPlanPrimitive[],
  layer: PlanLayer,
  view: SvgView,
): string[] {
  const inLayer = planPrimitivesInLayer(placed, layer)
  if (inLayer.length === 0) {
    return []
  }
  return [
    svgGroup(
      inLayer.map((entry) => renderPlacedPrimitive(entry, view)),
      // eslint-disable-next-line @typescript-eslint/naming-convention -- SVG attribute name.
      { 'data-layer': LAYER_GROUP_NAME[layer] },
    ),
  ]
}

/**
 * The primitives of every kind for each of the drawn floors, collected from the whole graph. A
 * node draws on another floor (a lower roof seen from the floor above) only when its own floor is
 * not drawn too, so the export shows it once.
 */
export function collectDrawnPrimitives(
  graph: SceneGraph,
  kinds: ElementKindRegistry,
  floorIds: readonly string[],
): readonly PlacedPlanPrimitive[] {
  const hostFloors = hostFloorByNodeId(graph)
  const drawnFloorIds = new Set(floorIds)
  return floorIds.flatMap((floorId) =>
    elementPlanPrimitives(graph, kinds, { floorId }).filter(({ nodeId }) =>
      drawsOnThisFloor(hostFloors.get(nodeId), floorId, drawnFloorIds),
    ),
  )
}

function hostFloorByNodeId(graph: SceneGraph): ReadonlyMap<string, string> {
  return new Map(
    Object.values(graph.elements).flatMap((nodes) => nodes.map((node) => [node.id, node.floorId])),
  )
}

function drawsOnThisFloor(
  hostFloorId: string | undefined,
  floorId: string,
  drawnFloorIds: ReadonlySet<string>,
): boolean {
  return hostFloorId === undefined || hostFloorId === floorId || !drawnFloorIds.has(hostFloorId)
}
