import { PORCH_KIND_ID } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { porchArmTool } from './porch-arm-tool'
import { porchHandleEditing } from './porch-handles'
import { PorchInspector } from './porch-inspector'
import { porchStepsTool } from './porch-steps-tool'
import { porchTool } from './porch-tool'

export const porchEditor: ElementEditor = {
  kind: PORCH_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: PorchInspector,
  tool: porchTool,
  secondaryTools: [porchStepsTool, porchArmTool],
  handles: porchHandleEditing,
}
