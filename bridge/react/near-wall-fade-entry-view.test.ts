import { describe, it, expect, vi } from 'vitest'

import { entryPose, type Side } from '../../core'
import { findByEntityId } from '../../engine/testing'
import { BUILTIN_ELEMENT_BUILDERS, createFramedSceneReconciler } from '../../engine'
import { mountNearWallFade, type FrameRecorder } from './near-wall-fade-frame-test-support'
import { opacitiesOf, squareRoomWithSouthWindow } from './near-wall-fade-test-support'

const frames = vi.hoisted((): FrameRecorder => ({ onFrame: undefined }))

vi.mock('@react-three/fiber', () => ({
  useFrame: (callback: FrameRecorder['onFrame']) => {
    frames.onFrame = callback
  },
}))

// A landscape pane at the live camera's field of view, where the fit camera stands closest.
const LANDSCAPE_VIEWPORT = { aspect: 1.6, fovRadians: (75 * Math.PI) / 180 }
// The front of the square room faces its south wall: plan y maps to world -z, so a camera in
// front of that wall stands at positive z.
const SOUTH_FRONT = { x: 0, y: -1 }

describe('the near-wall fade at the entry view', () => {
  it.each<Side>(['left', 'right'])(
    'keeps the front wall solid when the camera stands at the entry pose turned %s',
    (side) => {
      const framed = createFramedSceneReconciler({}, BUILTIN_ELEMENT_BUILDERS).reconcile(
        squareRoomWithSouthWindow(),
        {},
      )
      const southWall = findByEntityId(framed.root, 'wall:s')
      const solid = opacitiesOf(southWall)
      const { position } = entryPose(framed.framingBounds, SOUTH_FRONT, side, LANDSCAPE_VIEWPORT)
      const fade = mountNearWallFade(frames, framed, 'when-close')

      fade.frame(position)

      expect(opacitiesOf(southWall)).toEqual(solid)
    },
  )
})
