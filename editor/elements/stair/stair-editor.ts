import { STAIR_KIND_ID } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { StairInspector } from './stair-inspector'

export const stairEditor: ElementEditor = {
  kind: STAIR_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: StairInspector,
}
