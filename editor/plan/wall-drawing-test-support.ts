import { useState } from 'react'
import { createSelectionStore, type SelectionStore } from '../../bridge'
import {
  usePlanAuthoring,
  type PlanAuthoringDeps,
  type PlanAuthoringResult,
} from './use-plan-authoring'
import {
  usePlanInteraction,
  type PlanInteraction,
  type PlanInteractionDeps,
} from './use-plan-interaction'
import { useWallRun } from './use-wall-run'

export type WallDrawingDeps = Omit<PlanInteractionDeps, 'wallRun'> & {
  // A store of the test's own; a fresh one when absent.
  selection?: SelectionStore
}

export interface WallDrawing {
  interaction: PlanInteraction
  authoring: PlanAuthoringResult
}

/**
 * Mounts the pointer hook and the keyboard hook on one wall run, the way the plan view
 * does, so a pointer corner and a key press act on the same run.
 */
export function useWallDrawing({ selection, ...deps }: WallDrawingDeps): WallDrawing {
  const [ownSelection] = useState(createSelectionStore)
  const wallRun = useWallRun(deps)
  const interaction = usePlanInteraction({ ...deps, wallRun })
  const authoring = usePlanAuthoring({
    session: deps.session,
    selection: selection ?? ownSelection,
    tool: deps.tool,
    activeFloorId: deps.activeFloorId,
    wallRun,
  })
  return { interaction, authoring }
}

/** The keyboard hook alone, on a wall run of its own that the hook is the only user of. */
export function useAuthoringWithWallRun(
  deps: Omit<PlanAuthoringDeps, 'wallRun'>,
): PlanAuthoringResult {
  const wallRun = useWallRun(deps)
  return usePlanAuthoring({ ...deps, wallRun })
}
