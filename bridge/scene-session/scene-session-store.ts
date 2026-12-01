import {
  DEFAULT_COLOR_TEMPERATURE_K,
  type CameraPose,
  type OpenParts,
  type Vector3,
  type WalkState,
} from '../../core'

/** Where the departing 3D pane left the camera, and the orbit pivot it turned around. */
export interface SavedCamera {
  position: Vector3
  orbitTarget: Vector3
}

/** When the near walls fade: never, by the camera's distance, or at any distance (ADR-0220). */
export type RevealInteriorMode = 'off' | 'when-close' | 'always'

/**
 * Session state for the 3D preview, owned by the bridge rather than by the preview itself.
 *
 * Switching the view mode unmounts the preview subtree, so any state held inside it is
 * discarded. Keeping the state in a store that outlives the subtree lets a returning viewer
 * pick up the camera, scope, and reveal settings they left behind. ADR-0170 records the
 * decision.
 *
 * The shape copies `createEnvironmentSessionStore`: a factory closing over a snapshot plus a
 * listener set, so both stores read the same way at their call sites and both can back a
 * `useSyncExternalStore` subscription.
 */
export interface SceneSessionState {
  cameraMode: 'orbit' | 'walk'
  selectionEnabled: boolean
  revealInterior: RevealInteriorMode
  presetPose: CameraPose | null
  colorTemperatureK: number
  scope: 'floor' | 'building'
  showUnderground: boolean
  edgeOverlay: boolean
  aimGuide: boolean
  /** Replace this map (and never mutate an inner part set) on every change; mutating either in place will not notify subscribers. */
  openDoorIds: OpenParts
  savedCamera: SavedCamera | null
  walkPose: WalkState | null
  /** True once the stored session has been applied to the live view. */
  sessionRestored: boolean
  /**
   * True once a frame has drawn since the latest pipeline build settled and the ground texture
   * stopped loading. A build clears it as it starts, and so does a ground texture that starts to
   * load; the first frame drawn with neither in flight sets it again, so a frame drawn while the
   * pipeline is still building or the grass is still loading never counts. The name predates the
   * ground wait and is kept because the session field is read across the bridge and the timing
   * page.
   */
  frameDrawnSincePipelineSettled: boolean
}

/** The empty open-parts map behind the default snapshot. Stores copy it, they never hold it. */
const NO_OPEN_DOORS: OpenParts = new Map()

export const DEFAULT_SCENE_SESSION_STATE: SceneSessionState = Object.freeze({
  cameraMode: 'orbit',
  selectionEnabled: true,
  revealInterior: 'when-close',
  presetPose: null,
  colorTemperatureK: DEFAULT_COLOR_TEMPERATURE_K,
  scope: 'floor',
  showUnderground: true,
  edgeOverlay: false,
  aimGuide: true,
  openDoorIds: NO_OPEN_DOORS,
  savedCamera: null,
  walkPose: null,
  sessionRestored: false,
  frameDrawnSincePipelineSettled: false,
})

export interface SceneSessionStore {
  getSceneSession(): SceneSessionState
  updateSceneSession(patch: Partial<SceneSessionState>): void
  subscribe(listener: () => void): () => void
}

function changesAnyField(current: SceneSessionState, patch: Partial<SceneSessionState>): boolean {
  const patchedKeys = Object.keys(patch) as (keyof SceneSessionState)[]
  return patchedKeys.some((key) => !Object.is(current[key], patch[key]))
}

export function createSceneSessionStore(
  initial: Partial<SceneSessionState> = {},
): SceneSessionStore {
  let sceneSession: SceneSessionState = {
    ...DEFAULT_SCENE_SESSION_STATE,
    ...initial,
    openDoorIds: new Map(initial.openDoorIds ?? NO_OPEN_DOORS),
  }
  const listeners = new Set<() => void>()

  return {
    getSceneSession: () => sceneSession,
    updateSceneSession(patch) {
      if (!changesAnyField(sceneSession, patch)) {
        return
      }
      sceneSession = { ...sceneSession, ...patch }
      for (const listener of listeners) {
        listener()
      }
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
