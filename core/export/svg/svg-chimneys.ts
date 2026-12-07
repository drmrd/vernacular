import type { SceneGraph } from '../../scene/scene-graph'
import { svgPolygon } from './svg-document'
import type { SvgView } from './svg-view'

/** Chimney stack fill, a solid masonry mass darker than the room fill. */
const CHIMNEY_FILL = '#8a6f5e'

/** One filled closed shape per chimney stack node of the drawn floors; none when there is no stack. */
export function renderChimneys(graph: SceneGraph, view: SvgView): string[] {
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return (graph.chimneys ?? []).map((node) =>
    svgPolygon(node.corners.map(view.project), { fill: CHIMNEY_FILL, 'data-node-id': node.id }),
  )
  /* eslint-enable @typescript-eslint/naming-convention */
}
