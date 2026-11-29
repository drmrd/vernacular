import { render } from '@testing-library/react'
import { createElement, type ComponentProps } from 'react'

import type { Vector3 } from '../../core'
import type { FramedScene } from './framed-scene'
import { NearWallFade } from './near-wall-fade'

export type FrameCallback = (state: { camera: { position: Vector3 } }) => void

/** Holds the frame callback a test's stand-in for the 3D library's `useFrame` last received. */
export interface FrameRecorder {
  onFrame: FrameCallback | undefined
}

type FadeMode = ComponentProps<typeof NearWallFade>['mode']

/** Mounts the fade over a framed scene; each `frame` call draws one frame from a camera. */
export function mountNearWallFade(frames: FrameRecorder, framed: FramedScene, mode: FadeMode) {
  const element = (shown: FadeMode) =>
    createElement(NearWallFade, {
      targets: framed.nearWallTargets,
      roomPolygons: framed.roomPolygons,
      buildingTopWorld: framed.buildingTopWorld,
      framingBounds: framed.framingBounds,
      mode: shown,
    })
  const { rerender } = render(element(mode))
  return {
    show: (shown: FadeMode): void => rerender(element(shown)),
    frame: (position: Vector3): void => {
      if (frames.onFrame === undefined) throw new Error('the fade subscribed to no frame')
      frames.onFrame({ camera: { position } })
    },
  }
}
