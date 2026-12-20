import { useContext, useEffect } from 'react'
import { ActiveToolContext, DEFAULT_TOOL } from '../../tools/active-tool-context'
import { usePlanShown } from '../../viewport/view-mode'
import { PLACE_PORCH_STEPS_TOOL_ID } from './porch-steps-tool'
import { useFinishStepsPlacement } from './use-finish-steps-placement'

export interface StepsPlacement {
  readonly armed: boolean
  /** Absent where no press on the plan can follow: no tool can be armed, or the plan is hidden. */
  readonly arm?: (() => void) | undefined
  readonly finish: () => void
}

/**
 * The placement of steps as the inspector of the selected porch sees it. Hiding the plan ends an
 * armed placement. The steps tool cannot do that itself, because it unmounts with the plan.
 */
export function useStepsPlacement(): StepsPlacement {
  const activeTool = useContext(ActiveToolContext)
  const setTool = activeTool?.setTool
  const armed = activeTool?.tool === PLACE_PORCH_STEPS_TOOL_ID
  const planShown = usePlanShown()
  const finish = useFinishStepsPlacement()

  useEffect(() => {
    if (armed && !planShown) setTool?.(DEFAULT_TOOL)
  }, [armed, planShown, setTool])

  return {
    armed,
    arm: planShown && setTool ? () => setTool(PLACE_PORCH_STEPS_TOOL_ID) : undefined,
    finish,
  }
}
