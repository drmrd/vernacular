import { ROOF_KIND_ID } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { RoofInspector } from './roof-inspector'
import { roofTool } from './roof-tool'

export const roofEditor: ElementEditor = {
  kind: ROOF_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: RoofInspector,
  tool: roofTool,
}
