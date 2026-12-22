import { useFrame, useThree, type RootState } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'

import type { SceneAim } from '../../core'
import { createPlacementGhostGroup, reconcilePlacementGhost, type SceneView } from '../../engine'
import type {
  ScenePlacement as HeldPlacement,
  ScenePlacementStore,
} from '../scene-placement/scene-placement-store'
import { CLICK_TOLERANCE_PX, isClick, pointerNdc, type PointerPoint } from './pointer-click'
import type { NavMode } from './scene-nav-toolbar'
import { useHeldScenePlacement, useScenePlacementStore } from './scene-placement-context'
import { placementTakesPointer } from './scene-placement-gate'
import { useRequestFrame } from './use-request-frame'

// The placement the editor asks of the 3D pane: the held ghost is drawn in every camera mode, on
// the persistent scene beside the root so a pick or an aim never hits it, and in walk mode only a
// pointer move aims, a leave reports it, and a click within the tolerance places (ruling 7).

type AimRequest = Parameters<SceneView['aim']>[0]
type PointerPosition = Pick<PointerEvent, 'clientX' | 'clientY'>
type AimAtPointer = (pointer: PointerPosition) => SceneAim

// The ghost group joins the scene while a placement is held, and is emptied before it leaves.
function usePlacementGhost(placement: HeldPlacement | null): void {
  const scene = useThree((state) => state.scene)
  const requestFrame = useRequestFrame()
  const group = useMemo(() => createPlacementGhostGroup(), [])
  const held = placement !== null
  const ghost = placement?.ghost ?? null

  useLayoutEffect(() => {
    if (!held) return
    scene.add(group)
    return () => {
      reconcilePlacementGhost(group, null)
      scene.remove(group)
    }
  }, [scene, group, held])

  useLayoutEffect(() => {
    reconcilePlacementGhost(group, ghost)
  }, [group, ghost])

  useEffect(() => {
    requestFrame()
  }, [ghost, held, requestFrame])
}

function usePointerAim(aim: SceneView['aim']): AimAtPointer {
  const camera = useThree((state) => state.camera)
  const raycaster = useThree((state) => state.raycaster)
  const domElement = useThree((state) => state.gl.domElement)
  const viewportHeightPx = useThree((state) => state.size.height)
  return useCallback(
    (pointer) =>
      aim({
        raycaster,
        // The live pane's camera is a perspective one in both camera modes.
        camera: camera as AimRequest['camera'],
        ndc: pointerNdc(pointer, domElement),
        viewportHeightPx,
      }),
    [aim, raycaster, camera, domElement, viewportHeightPx],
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

function eyeOf(camera: SceneCamera): readonly number[] {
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
    const eye = eyeOf(camera)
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
        eye: eyeOf(camera),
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

interface ScenePlacementProps {
  /** The aim of the view's latest root, which `pick` shares. */
  aim: SceneView['aim']
  mode: NavMode
}

export function ScenePlacement({ aim, mode }: ScenePlacementProps) {
  const store = useScenePlacementStore()
  const placement = useHeldScenePlacement()
  usePlacementGhost(placement)
  const aimAt = usePointerAim(aim)
  const resting = useRef<RestingPointer | null>(null)
  const placementPointer = { store, aimAt, resting }
  usePlacementPointer(placementPointer, placementTakesPointer({ held: placement !== null, mode }))
  useAimAgainWhenTheEyeMoves(placementPointer)
  return null
}
