import { DIMENSION_KIND_ID, formatAdaptiveLength } from '../../../core'
import type { DimensionSceneNode } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { DimensionInspector } from './dimension-inspector'

export const dimensionEditor: ElementEditor = {
  kind: DIMENSION_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: DimensionInspector,
  measure: (node, preferences) =>
    `, ${formatAdaptiveLength((node as DimensionSceneNode).length, preferences)}`,
}
