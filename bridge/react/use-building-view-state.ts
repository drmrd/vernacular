import { useMemo, useSyncExternalStore } from 'react'

import {
  sceneSessionSetter,
  sceneSessionToggle,
  useSceneSessionStoreOrLocal,
} from './scene-session-context'
import type { SceneScope } from './view-scene-graph'

/** The 3D view's whole-building session state: its scope and the underground and roof
 *  visibility. */
export interface BuildingViewState {
  scope: SceneScope
  showUnderground: boolean
  showRoof: boolean
  setScope: (scope: SceneScope) => void
  toggleUnderground: () => void
  toggleRoof: () => void
}

/**
 * Per-view session state for the whole-building view (foundation section 5.3). The state lives
 * in the scene session store, so it outlasts the preview subtree's unmount when the view mode
 * changes (ADR-0170), and it stays out of the model and undo history whichever store backs it.
 * It seeds the active-floor scope with underground levels and roofs shown, and exposes a scope
 * setter and the underground and roof toggles for the navigation toolbar.
 */
export function useBuildingViewState(): BuildingViewState {
  const store = useSceneSessionStoreOrLocal()
  const session = useSyncExternalStore(store.subscribe, store.getSceneSession)
  const writers = useMemo(
    () => ({
      setScope: sceneSessionSetter(store, 'scope'),
      toggleUnderground: sceneSessionToggle(store, 'showUnderground'),
      toggleRoof: sceneSessionToggle(store, 'showRoof'),
    }),
    [store],
  )
  return {
    scope: session.scope,
    showUnderground: session.showUnderground,
    showRoof: session.showRoof,
    setScope: writers.setScope,
    toggleUnderground: writers.toggleUnderground,
    toggleRoof: writers.toggleRoof,
  }
}
