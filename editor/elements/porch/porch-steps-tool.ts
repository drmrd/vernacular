import type { ToolEntry } from '../../tools/tool-entry'
import { usePorchStepsSession } from './use-porch-steps-session'

export const PLACE_PORCH_STEPS_TOOL_ID = 'place-porch-steps'

export const porchStepsTool: ToolEntry = {
  id: PLACE_PORCH_STEPS_TOOL_ID,
  label: 'Add steps',
  cursor: 'crosshair',
  keepsSelection: true,
  takesPlanKeys: true,
  placesInScene: true,
  useSession: usePorchStepsSession,
}
