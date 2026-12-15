import { render } from '@testing-library/react'
import { createElement, type ComponentProps } from 'react'
import type { Mock } from 'vitest'

import type { Vector3 } from '../../core'
import type { FramedScene } from '../../engine'
import { NearWallFade } from './near-wall-fade'

export type FrameCallback = (state: { camera: { position: Vector3 } }) => void

/** Holds the frame callback a test's stand-in for the 3D library's `useFrame` last received. */
export interface FrameRecorder {
  onFrame: FrameCallback | undefined
  /** The stand-in for the 3D library's `invalidate`, which asks the on-demand canvas for a frame. */
  invalidate: Mock<() => void>
}

type FadeMode = ComponentProps<typeof NearWallFade>['mode']

/** Mounts the fade over a framed scene; each `frame` call draws one frame from a camera. */
export function mountNearWallFade(frames: FrameRecorder, framed: FramedScene, mode: FadeMode) {
  const element = (scene: FramedScene, shown: FadeMode) =>
    createElement(NearWallFade, {
      targets: scene.nearWallTargets,
      roomPolygons: scene.roomPolygons,
      buildingTopWorld: scene.buildingTopWorld,
      framingBounds: scene.framingBounds,
      mode: shown,
    })
  const { rerender } = render(element(framed, mode))
  let shownMode = mode
  return {
    show: (shown: FadeMode): void => {
      shownMode = shown
      rerender(element(framed, shown))
    },
    /** Swaps in a rebuilt scene, so the fade gets a new set of wall targets. */
    rebuild: (rebuilt: FramedScene): void => rerender(element(rebuilt, shownMode)),
    frame: (position: Vector3): void => {
      if (frames.onFrame === undefined) throw new Error('the fade subscribed to no frame')
      frames.onFrame({ camera: { position } })
    },
  }
}
