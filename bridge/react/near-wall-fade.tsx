import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'

import {
  boundsRadius,
  cameraOutsideBuilding,
  type Bounds3,
  type Point,
  type Vector3,
} from '../../core'
import {
  restoreNearWallTransparency,
  restoreUnenrolledNearWallTargets,
  updateNearWallTransparency,
  type NearWallTarget,
} from '../../engine'
import type { RevealInteriorMode, SceneSessionState } from '../scene-session/scene-session-store'
import { useRequestFrame } from './use-request-frame'

const RADII_PER_DIAGONAL = 2

/**
 * The slice of the framed scene the fade decision reads: the room outlines and the
 * building's top elevation. Kept as one named shape so the pure predicate and the
 * component's props cannot drift apart.
 */
type FadeGeometry = {
  roomPolygons: readonly (readonly Point[])[]
  buildingTopWorld?: number | undefined
}

/**
 * Reports whether the orbit camera counts as outside the building, so the near-wall
 * fade should engage: a thin wrapper over core's cameraOutsideBuilding that reads the
 * room outlines and building top elevation off the framed scene's shape rather than
 * taking them as separate positional arguments (issue #609).
 */
// eslint-disable-next-line react-refresh/only-export-components -- the pure predicate ships beside the component that calls it each frame and this slice's test imports fadeCameraOutside from ./near-wall-fade.
export function fadeCameraOutside(cameraWorld: Vector3, framed: FadeGeometry): boolean {
  return cameraOutsideBuilding(cameraWorld, framed.roomPolygons, framed.buildingTopWorld)
}

/** The fade mode a frame runs in: walking never fades, whatever the reveal-interior state. */
// eslint-disable-next-line react-refresh/only-export-components -- the pure mode rule ships beside the component whose mode prop it decides.
export function nearWallFadeMode(
  navMode: SceneSessionState['cameraMode'],
  state: RevealInteriorMode,
): RevealInteriorMode {
  return navMode === 'orbit' ? state : 'off'
}

// Fades the prepared exterior walls each frame from the live camera, so a wall the
// camera is outside of turns transparent and the interior shows through it (issue #122).
// It reads the live camera through useFrame rather than reframing, so it never moves the
// camera; it only sets material opacity. The fade runs in orbit only: while walking on the
// floor the camera is inside the building, where fading the surrounding walls would be
// wrong, so each frame restores every wall to its opaque baseline instead (issue #256).
// The same reasoning holds for an orbit camera dollied inside the footprint, so the fade
// also stands down whenever the live camera sits inside a room outline (issue #256).
export function NearWallFade({
  targets,
  mode,
  framingBounds,
  roomPolygons,
  buildingTopWorld,
}: FadeGeometry & {
  targets: NearWallTarget[]
  mode: RevealInteriorMode
  framingBounds: Bounds3 | null
}) {
  // The set this component last drove, so a rebuild that drops a wall can be seen here.
  const previousTargets = useRef(targets)
  const requestFrame = useRequestFrame()
  // A new mode or a new wall set changes what the walls show, so an idle view draws it.
  useEffect(() => {
    requestFrame()
  }, [mode, targets, requestFrame])
  useFrame(({ camera }) => {
    restoreUnenrolledNearWallTargets(previousTargets.current, targets)
    previousTargets.current = targets
    if (mode === 'off' || !fadeCameraOutside(camera.position, { roomPolygons, buildingTopWorld })) {
      restoreNearWallTransparency(targets)
    } else if (mode === 'always') {
      updateNearWallTransparency(targets, camera.position)
    } else {
      const diagonal = framingBounds === null ? 0 : boundsRadius(framingBounds) * RADII_PER_DIAGONAL
      updateNearWallTransparency(targets, camera.position, { diagonal })
    }
  })
  return null
}
