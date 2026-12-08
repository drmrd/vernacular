import { chimneyKind } from '../../scene/chimney-kind'
import { nodesOf } from '../../scene/nodes-of'
import type { SceneGraph } from '../../scene/scene-graph'
import { svgGroup, svgPolygon, WALL_INK } from './svg-document'
import type { SvgView } from './svg-view'

/** Chimney stack fill, mirroring the on-screen plan wall poche (redeclared in core). */
const CHIMNEY_FILL = '#d9cdb4'
/** Chimney stack outline width in plan millimeters. */
const CHIMNEY_OUTLINE_WIDTH_MM = 20

/**
 * The chimneys layer: one outlined closed shape per chimney stack node of the drawn
 * floors, in one group. Empty when there is no stack, so the plan text is unchanged.
 */
export function renderChimneys(graph: SceneGraph, view: SvgView): string[] {
  const nodes = nodesOf(graph, chimneyKind)
  if (nodes.length === 0) {
    return []
  }
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  const polygons = nodes.map((node) =>
    svgPolygon(node.corners.map(view.project), {
      fill: CHIMNEY_FILL,
      stroke: WALL_INK,
      'stroke-width': CHIMNEY_OUTLINE_WIDTH_MM,
      'data-node-id': node.id,
    }),
  )
  return [svgGroup(polygons, { 'data-layer': 'chimneys' })]
  /* eslint-enable @typescript-eslint/naming-convention */
}
