import { useContext } from 'react'
import { ActiveToolContext } from '../../tools/active-tool-context'
import { usePlanShown } from '../../viewport/view-mode'
import { PLACE_PORCH_STEPS_TOOL_ID } from './porch-steps-tool'
import { useFinishStepsPlacement } from './use-finish-steps-placement'

export interface StepsPlacement {
  /** Absent where no press on the plan can follow: no tool can be armed, or the plan is hidden. */
  readonly arm?: (() => void) | undefined
  readonly finish: () => void
}

/** The placement of steps as the inspector of the selected porch sees it. */
export function useStepsPlacement(): StepsPlacement {
  const setTool = useContext(ActiveToolContext)?.setTool
  const planShown = usePlanShown()
  const finish = useFinishStepsPlacement()

  return {
    arm: planShown && setTool ? () => setTool(PLACE_PORCH_STEPS_TOOL_ID) : undefined,
    finish,
  }
}
