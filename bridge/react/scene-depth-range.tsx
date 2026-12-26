import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import { sceneDepthRange, type Bounds3 } from '../../core'
import { cameraViewport } from './fit-camera'
import { useRequestFrame } from './use-request-frame'
import { WALK_RADIUS_MM } from './walk-session'

/**
 * Keeps the near and far planes of the live camera on `bounds`; never moves the camera. The far
 * plane reaches past `bounds` from where the camera stands. Each frame checks it again, because a
 * zoom, an orbit, a pan, or a walk step moves the camera without a render. During a walk the near
 * plane also stays inside the distance the walker keeps from a wall.
 */
export function SceneDepthRange({ bounds, walking }: { bounds: Bounds3 | null; walking: boolean }) {
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)
  const requestFrame = useRequestFrame()
  const updateDepthRange = (): boolean => {
    const clearance = { distance: WALK_RADIUS_MM, viewport: cameraViewport(camera, size) }
    const range = sceneDepthRange(bounds, {
      position: camera.position,
      clearance: walking ? clearance : undefined,
    })
    if (range === null) return false
    if (camera.near === range.near && camera.far === range.far) return false
    camera.near = range.near
    camera.far = range.far
    camera.updateProjectionMatrix()
    return true
  }
  // No dependency list: an applied pose sets the planes too, so every render compares them.
  useLayoutEffect(() => {
    if (updateDepthRange()) requestFrame()
  })
  // The frame about to be drawn already uses the new planes, so this asks for no other. A priority
  // above the default would turn off the automatic render.
  useFrame(() => {
    updateDepthRange()
  })
  return null
}
