import { useThree } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import { sceneDepthRange, type Bounds3 } from '../../core'
import { cameraViewport } from './fit-camera'
import { useRequestFrame } from './use-request-frame'
import { WALK_RADIUS_MM } from './walk-session'

/**
 * Keeps the near and far planes of the live camera on `bounds`; never moves the camera. The far
 * plane reaches past `bounds` from where the camera stands. During a walk the near plane also
 * stays inside the distance the walker keeps from a wall.
 */
export function SceneDepthRange({ bounds, walking }: { bounds: Bounds3 | null; walking: boolean }) {
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)
  const requestFrame = useRequestFrame()
  // No dependency list: an applied pose sets the planes too, so every render compares them.
  useLayoutEffect(() => {
    const clearance = { distance: WALK_RADIUS_MM, viewport: cameraViewport(camera, size) }
    const range = sceneDepthRange(bounds, {
      position: camera.position,
      clearance: walking ? clearance : undefined,
    })
    if (range === null) return
    if (camera.near === range.near && camera.far === range.far) return
    camera.near = range.near
    camera.far = range.far
    camera.updateProjectionMatrix()
    requestFrame()
  })
  return null
}
