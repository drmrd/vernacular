import { useContext } from 'react'
import { ActiveToolContext } from '../../tools/active-tool-context'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { usePlanShown } from '../../viewport/view-mode'
import { PLACE_PORCH_STEPS_TOOL_ID } from './porch-steps-tool'
import { STEPS_ADDED, useFinishStepsPlacement } from './use-finish-steps-placement'

export interface StepsPlacement {
  /** Absent where no press on the plan can follow: no tool can be armed, or the plan is hidden. */
  readonly arm?: (() => void) | undefined
  /** Says that steps were added. It ends the placement when that is armed, and no other tool. */
  readonly finish: () => void
}

/** The placement of steps as the inspector of the selected porch sees it. */
export function useStepsPlacement(): StepsPlacement {
  const activeTool = useContext(ActiveToolContext)
  const setTool = activeTool?.setTool
  const planShown = usePlanShown()
  const finishPlacement = useFinishStepsPlacement()
  const { show } = useToolFeedback()

  return {
    arm: planShown && setTool ? () => setTool(PLACE_PORCH_STEPS_TOOL_ID) : undefined,
    finish:
      activeTool?.tool === PLACE_PORCH_STEPS_TOOL_ID ? finishPlacement : () => show(STEPS_ADDED),
  }
}
