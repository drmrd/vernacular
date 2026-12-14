import { DIMENSION_KIND_ID, dimensionGeometry, formatAdaptiveLength, midpoint } from '../../../core'
import type { DimensionSceneNode } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { DimensionInspector } from './dimension-inspector'

export const dimensionEditor: ElementEditor<DimensionSceneNode> = {
  kind: DIMENSION_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: DimensionInspector,
  measure: (node, preferences) => `, ${formatAdaptiveLength(node.length, preferences)}`,
  anchor: (node) => {
    const geometry = dimensionGeometry(node.start, node.end, node.offset)
    return midpoint(geometry.lineStart, geometry.lineEnd)
  },
  moveGhost: ({ start, end }) => [{ start, end }],
}
