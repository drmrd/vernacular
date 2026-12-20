import { CHIMNEY_KIND_ID } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { ChimneyInspector } from './chimney-inspector'
import { turnChimney } from './chimney-selection-turn'
import { chimneyTool } from './chimney-tool'

export const chimneyEditor: ElementEditor = {
  kind: CHIMNEY_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: ChimneyInspector,
  tool: chimneyTool,
  turn: turnChimney,
}
