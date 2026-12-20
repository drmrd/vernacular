import { useCallback, useContext } from 'react'
import { SceneSessionContext } from '../../bridge'
import { useOptionalViewMode } from '../viewport/view-mode'

/**
 * Reads, at the moment of a key press, whether a walk runs in the 3D pane beside the plan. The walk
 * then owns its keys, R among them. The store keeps walk mode after the 3D pane closes, so the view
 * mode decides too. A bare plan render has neither and reads false.
 */
export function useWalkBesidePlan(): () => boolean {
  const splitView = useOptionalViewMode()?.mode === 'split'
  const sceneSession = useContext(SceneSessionContext)
  return useCallback(
    () => splitView && sceneSession?.getSceneSession().cameraMode === 'walk',
    [splitView, sceneSession],
  )
}
