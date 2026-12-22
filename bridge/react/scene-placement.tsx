import { useThree } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from 'react'

import type { SceneAim } from '../../core'
import { createPlacementGhostGroup, reconcilePlacementGhost, type SceneView } from '../../engine'
import type {
  ScenePlacement as HeldPlacement,
  ScenePlacementStore,
} from '../scene-placement/scene-placement-store'
import { CLICK_TOLERANCE_PX, isClick, pointerNdc, type PointerPoint } from './pointer-click'
import type { NavMode } from './scene-nav-toolbar'
import { useScenePlacementStore } from './scene-placement-context'
import { placementTakesPointer } from './scene-placement-gate'
import { useRequestFrame } from './use-request-frame'

// The placement the editor asks of the 3D pane: the held ghost is drawn in every camera mode, on
// the persistent scene beside the root so a pick or an aim never hits it, and in walk mode only a
// pointer move aims, a leave reports it, and a click within the tolerance places (ruling 7).

type AimRequest = Parameters<SceneView['aim']>[0]
type PointerPosition = Pick<PointerEvent, 'clientX' | 'clientY'>
type AimAtPointer = (pointer: PointerPosition) => SceneAim

const NO_SUBSCRIPTION = () => () => {}

function useHeldPlacement(store: ScenePlacementStore | null): HeldPlacement | null {
  return useSyncExternalStore(store?.subscribe ?? NO_SUBSCRIPTION, () => store?.get() ?? null)
}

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

function usePlacementPointer(
  store: ScenePlacementStore | null,
  takesPointer: boolean,
  aimAt: AimAtPointer,
): void {
  const domElement = useThree((state) => state.gl.domElement)
  useEffect(() => {
    if (!takesPointer || store === null) return
    let pressedAt: PointerPoint | null = null
    const onPointerMove = (event: PointerEvent) => store.get()?.onAim(aimAt(event))
    const onPointerLeave = () => store.get()?.onLeave()
    const onPointerDown = (event: PointerEvent) => {
      pressedAt = event.button === 0 ? pointAt(event) : null
    }
    const onPointerUp = (event: PointerEvent) => {
      const down = pressedAt
      pressedAt = null
      if (down !== null && isClick(down, pointAt(event), CLICK_TOLERANCE_PX)) {
        store.get()?.onPlace(aimAt(event))
      }
    }
    const listeners = {
      pointermove: onPointerMove,
      pointerleave: onPointerLeave,
      pointerdown: onPointerDown,
      pointerup: onPointerUp,
    }
    for (const [type, listener] of Object.entries(listeners)) {
      domElement.addEventListener(type, listener as EventListener)
    }
    return () => {
      for (const [type, listener] of Object.entries(listeners)) {
        domElement.removeEventListener(type, listener as EventListener)
      }
    }
  }, [domElement, store, takesPointer, aimAt])
}

interface ScenePlacementProps {
  /** The aim of the view's latest root, which `pick` shares. */
  aim: SceneView['aim']
  mode: NavMode
}

export function ScenePlacement({ aim, mode }: ScenePlacementProps) {
  const store = useScenePlacementStore()
  const placement = useHeldPlacement(store)
  usePlacementGhost(placement)
  const aimAt = usePointerAim(aim)
  usePlacementPointer(store, placementTakesPointer({ held: placement !== null, mode }), aimAt)
  return null
}
