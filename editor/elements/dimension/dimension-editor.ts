import { Ruler } from '@phosphor-icons/react'
import { DIMENSION_KIND_ID, dimensionGeometry, formatAdaptiveLength, midpoint } from '../../../core'
import type { DimensionSceneNode } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { DimensionInspector } from './dimension-inspector'

export const dimensionEditor: ElementEditor<DimensionSceneNode> = {
  kind: DIMENSION_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: DimensionInspector,
  measure: (dimension, preferences) => `, ${formatAdaptiveLength(dimension.length, preferences)}`,
  anchor: (dimension) => {
    const geometry = dimensionGeometry(dimension.start, dimension.end, dimension.offset)
    return midpoint(geometry.lineStart, geometry.lineEnd)
  },
  moveGhost: (dimension) => [{ start: dimension.start, end: dimension.end }],
  tool: {
    id: 'dimension',
    label: 'Dimension',
    icon: Ruler,
    cursor: 'crosshair',
    chip: { section: 'annotate', order: 0 },
  },
}
