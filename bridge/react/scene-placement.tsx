import { useFrame, useThree, type RootState } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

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
// the pointer is captured, a pointer move aims, a leave reports it, and a click within the
// tolerance places.

type AimRequest = Parameters<SceneView['aim']>[0]
type PointerPosition = Pick<PointerEvent, 'clientX' | 'clientY'>
type AimAtPointer = (pointer: PointerPosition) => SceneAim

function usePointerAim(aim: SceneView['aim']): AimAtPointer {
  const camera = useThree((state) => state.camera)
  const raycaster = useThree((state) => state.raycaster)
  const domElement = useThree((state) => state.gl.domElement)
  const viewportHeightPx = useThree((state) => state.size.height)
  // Read at the aim, not a dependency: a resize must not tear down the listeners and forget the
  // pointer that rests on the canvas.
  const viewportHeight = useRef(viewportHeightPx)
  useLayoutEffect(() => {
    viewportHeight.current = viewportHeightPx
  }, [viewportHeightPx])
  return useCallback(
    (pointer) =>
      aim({
        raycaster,
        // The live pane's camera is a perspective one in both camera modes.
        camera: camera as AimRequest['camera'],
        ndc: pointerNdc(pointer, domElement),
        viewportHeightPx: viewportHeight.current,
      }),
    [aim, raycaster, camera, domElement],
  )
}

function pointAt(event: PointerEvent): PointerPoint {
  return { x: event.clientX, y: event.clientY }
}

type SceneCamera = RootState['camera']

/** Where the pointer rests on the canvas, and the eye's world matrix when it last aimed there. */
interface RestingPointer {
  readonly pointer: PointerPosition
  readonly eye: readonly number[]
}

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
  readonly aimAt: AimAtPointer
  readonly resting: RefObject<RestingPointer | null>
}

// A walk or a look moves the eye under a pointer that rests, so the aim there changes too.
function useAimAgainWhenTheEyeMoves({ store, aimAt, resting }: PlacementPointer): void {
  const camera = useThree((state) => state.camera)
  useFrame(() => {
    const last = resting.current
    if (last === null) return
    const eye = freshEyeMatrix(camera)
    if (sameEye(eye, last.eye)) return
    resting.current = { pointer: last.pointer, eye }
    store?.get()?.onAim(aimAt(last.pointer))
  })
}

// A pointer move aims and leaves the pointer resting there, a leave reports it, and a primary
// click within the tolerance places with the aim at the release.
function placementListeners(
  { store, aimAt, resting }: PlacementPointer & { readonly store: ScenePlacementStore },
  camera: SceneCamera,
): Record<string, (event: PointerEvent) => void> {
  let pressedAt: PointerPoint | null = null
  return {
    pointermove: (event) => {
      resting.current = {
        pointer: { clientX: event.clientX, clientY: event.clientY },
        eye: freshEyeMatrix(camera),
      }
      store.get()?.onAim(aimAt(event))
    },
    pointerleave: () => {
      resting.current = null
      store.get()?.onLeave()
    },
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

function usePlacementPointer(placementPointer: PlacementPointer, takesPointer: boolean): void {
  const { store, aimAt, resting } = placementPointer
  const domElement = useThree((state) => state.gl.domElement)
  const camera = useThree((state) => state.camera)
  useEffect(() => {
    if (!takesPointer || store === null) return
    const listeners = Object.entries(placementListeners({ store, aimAt, resting }, camera))
    for (const [type, listener] of listeners) {
      domElement.addEventListener(type, listener as EventListener)
    }
    return () => {
      resting.current = null
      for (const [type, listener] of listeners) {
        domElement.removeEventListener(type, listener as EventListener)
      }
    }
  }, [domElement, camera, store, takesPointer, aimAt, resting])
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
  const aimAt = usePointerAim(aim)
  const resting = useRef<RestingPointer | null>(null)
  const placementPointer = { store, aimAt, resting }
  const locked = usePointerLockedWithin(useThree((state) => state.gl.domElement))
  const takesPointer = placementTakesPointer({ held: placement !== null, mode, locked })
  usePlacementPointer(placementPointer, takesPointer)
  useAimAgainWhenTheEyeMoves(placementPointer)
  useReportViewForward(store, placement !== null)
  return null
}
