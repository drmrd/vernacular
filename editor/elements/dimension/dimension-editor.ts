import { DIMENSION_KIND_ID } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { DimensionInspector } from './dimension-inspector'

export const dimensionEditor: ElementEditor = {
  kind: DIMENSION_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: DimensionInspector,
}
