import { useFrame, useThree, type RootState } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'

import type { Point, SceneAim } from '../../core'
import type { SceneView } from '../../engine'
import type { ScenePlacementStore } from '../scene-placement/scene-placement-store'
import { CLICK_TOLERANCE_PX, isClick, pointerNdc, type PointerPoint } from './pointer-click'
import type { NavMode } from './scene-nav-toolbar'
import { useHeldScenePlacement, useScenePlacementStore } from './scene-placement-context'
import { placementTakesPointer } from './scene-placement-gate'
import { usePlacementGhostGroup } from './use-placement-ghost-group'
import { usePointerLockedWithin } from './use-pointer-locked-within'

// The placement the editor asks of the 3D pane: the held ghost is drawn in every camera mode, on
// the persistent scene beside the root so a pick or an aim never hits it. In walk mode only, while
// the pointer is captured, the center of the view aims and a click within the tolerance places.

type AimRequest = Parameters<SceneView['aim']>[0]
type AimThrough = (ndc: PointerPoint) => SceneAim

const VIEW_CENTER: PointerPoint = { x: 0, y: 0 }

function useAimThrough(aim: SceneView['aim']): AimThrough {
  const camera = useThree((state) => state.camera)
  const raycaster = useThree((state) => state.raycaster)
  const viewportHeightPx = useThree((state) => state.size.height)
  // Read at the aim, not dependencies: a resize of the pane must not aim by itself.
  const latest = useRef({ aim, viewportHeightPx })
  useLayoutEffect(() => {
    latest.current = { aim, viewportHeightPx }
  }, [aim, viewportHeightPx])
  return useCallback(
    (ndc) =>
      latest.current.aim({
        raycaster,
        // The live pane's camera is a perspective one in both camera modes.
        camera: camera as AimRequest['camera'],
        ndc,
        viewportHeightPx: latest.current.viewportHeightPx,
      }),
    [raycaster, camera],
  )
}

function pointAt(event: PointerEvent): PointerPoint {
  return { x: event.clientX, y: event.clientY }
}

type SceneCamera = RootState['camera']

// Brings the camera's world matrix up to date first, so the eye it reads is this frame's.
function freshEyeMatrix(camera: SceneCamera): readonly number[] {
  camera.updateMatrixWorld()
  return Array.from(camera.matrixWorld.elements)
}

function sameEye(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index])
}

interface PlacementPointer {
  readonly store: ScenePlacementStore | null
  readonly aimThrough: AimThrough
  readonly takesPointer: boolean
}

// Aims once when the placement takes the pointer, and again on each frame after the eye walked or
// turned. It follows the boolean and not the held placement: an aim moves the ghost, which replaces
// the held placement, so an aim on that change would aim again without end.
function useAimAtTheViewCenter({ store, aimThrough, takesPointer }: PlacementPointer): void {
  const camera = useThree((state) => state.camera)
  const lastAimedEye = useRef<readonly number[] | null>(null)
  const reportCenterAim = useCallback(() => {
    lastAimedEye.current = freshEyeMatrix(camera)
    store?.get()?.onAim(aimThrough(VIEW_CENTER))
  }, [camera, store, aimThrough])
  useEffect(() => {
    if (!takesPointer) return
    reportCenterAim()
    return () => {
      lastAimedEye.current = null
    }
  }, [takesPointer, reportCenterAim])
  useFrame(() => {
    const lastEye = lastAimedEye.current
    if (lastEye !== null && !sameEye(freshEyeMatrix(camera), lastEye)) reportCenterAim()
  })
}

// A primary click within the tolerance places with the aim at the release.
function placementListeners(
  store: ScenePlacementStore,
  aimAt: (event: PointerEvent) => SceneAim,
): Record<string, (event: PointerEvent) => void> {
  let pressedAt: PointerPoint | null = null
  return {
    pointerdown: (event) => {
      pressedAt = event.button === 0 ? pointAt(event) : null
    },
    pointerup: (event) => {
      const down = pressedAt
      pressedAt = null
      if (down !== null && isClick(down, pointAt(event), CLICK_TOLERANCE_PX)) {
        store.get()?.onPlace(aimAt(event))
      }
    },
  }
}

function usePlaceOnClick({ store, aimThrough, takesPointer }: PlacementPointer): void {
  const domElement = useThree((state) => state.gl.domElement)
  useEffect(() => {
    if (!takesPointer || store === null) return
    const aimAt = (event: PointerEvent) => aimThrough(pointerNdc(event, domElement))
    const listeners = Object.entries(placementListeners(store, aimAt))
    for (const [type, listener] of listeners) {
      domElement.addEventListener(type, listener as EventListener)
    }
    return () => {
      for (const [type, listener] of listeners) {
        domElement.removeEventListener(type, listener as EventListener)
      }
    }
  }, [domElement, store, takesPointer, aimThrough])
}

// Below this length of its level part, the eye looks too nearly straight down to name a direction.
const LEAST_LEVEL_LENGTH = 1e-6

// The eye looks down the negated third column of its world matrix, and plan y is world -z. Null
// for an eye that looks straight up or down, so the arrow keys keep the plan directions.
function planForwardOf(camera: SceneCamera): Point | null {
  camera.updateMatrixWorld()
  const { elements } = camera.matrixWorld
  const x = -elements[8]
  const y = elements[10]
  const length = Math.hypot(x, y)
  return length < LEAST_LEVEL_LENGTH ? null : { x: x / length, y: y / length }
}

// While a placement is held the store knows which way the camera looks in plan, from the hold on
// and again each frame, so the arrow keys of the 3D-only view can follow the camera.
function useReportViewForward(store: ScenePlacementStore | null, held: boolean): void {
  const camera = useThree((state) => state.camera)
  useEffect(() => {
    if (held) store?.setViewForward(planForwardOf(camera))
  }, [store, held, camera])
  useFrame(() => {
    if (held) store?.setViewForward(planForwardOf(camera))
  })
}

interface ScenePlacementProps {
  /** The aim of the view's latest root, which `pick` shares. */
  aim: SceneView['aim']
  mode: NavMode
}

export function ScenePlacement({ aim, mode }: ScenePlacementProps) {
  const store = useScenePlacementStore()
  const placement = useHeldScenePlacement()
  usePlacementGhostGroup(placement?.ghost ?? null, placement !== null)
  const aimThrough = useAimThrough(aim)
  const locked = usePointerLockedWithin(useThree((state) => state.gl.domElement))
  const takesPointer = placementTakesPointer({ held: placement !== null, mode, locked })
  const placementPointer = { store, aimThrough, takesPointer }
  usePlaceOnClick(placementPointer)
  useAimAtTheViewCenter(placementPointer)
  useReportViewForward(store, placement !== null)
  return null
}
