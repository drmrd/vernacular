import type { ToolEntry } from '../../tools/tool-entry'
import { usePorchStepsTool } from './use-porch-steps-tool'

export const PLACE_PORCH_STEPS_TOOL_ID = 'place-porch-steps'

export const porchStepsTool: ToolEntry = {
  id: PLACE_PORCH_STEPS_TOOL_ID,
  label: 'Add steps',
  cursor: 'crosshair',
  keepsSelection: true,
  usePointerHandlers: usePorchStepsTool,
}
