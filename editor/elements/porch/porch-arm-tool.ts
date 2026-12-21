import type { ToolEntry } from '../../tools/tool-entry'
import { usePorchArmTool } from './use-porch-arm-tool'

export const ADD_PORCH_ARM_TOOL_ID = 'add-porch-arm'

export const porchArmTool: ToolEntry = {
  id: ADD_PORCH_ARM_TOOL_ID,
  label: 'Add arm',
  cursor: 'crosshair',
  keepsSelection: true,
  takesPlanKeys: true,
  usePointerHandlers: usePorchArmTool,
}
