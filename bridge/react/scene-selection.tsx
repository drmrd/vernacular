import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo } from 'react'

import { type ElementRef, type SurfaceRef, wholeSurfaceOf } from '../../core'
import {
  createSelectionOutlineGroup,
  pickSceneAt,
  reconcileSelectionOutline,
  type SceneRoot,
  type SceneView,
} from '../../engine'
import type { PerceivedColorStore } from '../perceived-color/perceived-color-store'
import { CLICK_TOLERANCE_PX, isClick, pointerNdc, type PointerPoint } from './pointer-click'
import { useRequestFrame } from './use-request-frame'
import { usePerceivedColorStore } from './perceived-color-context'
import { useSelection, useSelectionIds } from './selection-context'
import { useSurfaceSelection } from './surface-selection-context'

// A pointer click selects the entity under the cursor and writes the shared bridge
// selection (so the plan reflects it); a modifier click toggles it, and a click on empty
// space clears. Selection commits on pointer release, and only when the press and release
// land within the click tolerance, so a drag to orbit or pan the camera does not select
// whatever sat under the press. The selection outline overlay is reconciled whenever the
// selection or the geometry changes, and lives on the persistent render scene, not the
// keyed geometry group. A click that lands on a paintable surface also requests a
// perceived-color sample at the picked point for an optional on-screen readout; the
// request is a no-op when no readout store is mounted. The scene-webgl tier proves the
// glue; the pick, the click discriminator, and the outline logic are
// unit-tested.

// pickSceneAt's argument carries the three camera and raycaster types, so reusing them
// here keeps this bridge module free of a direct three import (engine owns three).
type PickContext = Parameters<typeof pickSceneAt>[0]

interface PointerSelectionDeps {
  domElement: HTMLCanvasElement
  camera: PickContext['camera']
  raycaster: PickContext['raycaster']
  pick: SceneView['pick']
  selection: ReturnType<typeof useSelection>
  surfaceSelection: ReturnType<typeof useSurfaceSelection>
  perceivedColor?: PerceivedColorStore | null
}

// No control may store a paint entry for an outdoor face until the plan file format
// describes its key (ADR-0296), so a click on one targets the whole side. The color sample
// must name that same surface, or the readout hides.
function wholeSideOfOutdoorFace(surface: SurfaceRef): SurfaceRef {
  if (surface.kind !== 'wall-face' || surface.region !== 'exterior') return surface
  return { kind: 'wall-face', wallId: surface.wallId, side: surface.side }
}

// The first click on a roof paints the whole roof; a click on the already selected roof
// keeps the picked plane.
function paintTargetFor(
  surface: SurfaceRef,
  element: ElementRef | null,
  selection: PointerSelectionDeps['selection'],
): SurfaceRef {
  const alreadySelected = element !== null && selection.isSelected(element)
  return alreadySelected ? surface : wholeSurfaceOf(surface)
}

// Picks the entity under the release point and writes the shared selection: a modifier
// click toggles, a plain click selects, and a click on empty space clears. A click
// paints the wall face or floor the pointer hits, so the active paint target stays
// consistent across the 2D plan and the 3D model (ADR-0056). A pick with no surface
// clears the perceived-color readout.
export function commitSelectionAt(event: PointerEvent, deps: PointerSelectionDeps): void {
  const { domElement, camera, raycaster, pick, selection, surfaceSelection, perceivedColor } = deps
  const ndc = pointerNdc(event, domElement)
  const { element, surface } = pick({ raycaster, camera, ndc })
  if (surface === null) {
    perceivedColor?.clear()
  } else {
    const target = wholeSideOfOutdoorFace(surface)
    surfaceSelection.select(paintTargetFor(target, element, selection))
    // The readout is an optional enhancement to click-to-select, not a required
    // dependency of it, so selection must keep working when no store is mounted
    // (isolated tests and any host that skips the perceived-color provider).
    perceivedColor?.requestSample(target, ndc)
  }
  const additive = event.shiftKey || event.metaKey || event.ctrlKey
  if (element === null) {
    if (!additive) selection.clear()
    return
  }
  if (additive) {
    selection.toggle(element)
  } else {
    selection.select(element)
  }
}

// Commits a selection on pointer release only when the press and release land within the
// click tolerance, so a drag to orbit or pan the camera is a camera move, not a pick. When
// selection is disabled (walk mode), the click-to-select listeners are not attached, so a
// walk-mode click engages pointer lock for mouse-look only and never commits a pick.
function useScenePointerSelection(deps: PointerSelectionDeps, enabled: boolean): void {
  const { domElement } = deps
  useEffect(() => {
    if (!enabled) return
    let pressedAt: PointerPoint | null = null
    function onPointerDown(event: PointerEvent) {
      pressedAt = { x: event.clientX, y: event.clientY }
    }
    function onPointerUp(event: PointerEvent) {
      const down = pressedAt
      pressedAt = null
      if (down === null) return
      const up = { x: event.clientX, y: event.clientY }
      if (isClick(down, up, CLICK_TOLERANCE_PX)) commitSelectionAt(event, deps)
    }
    domElement.addEventListener('pointerdown', onPointerDown)
    domElement.addEventListener('pointerup', onPointerUp)
    return () => {
      domElement.removeEventListener('pointerdown', onPointerDown)
      domElement.removeEventListener('pointerup', onPointerUp)
    }
  }, [domElement, deps, enabled])
}

interface SceneSelectionProps {
  /** The drawn scene, which the outline reads; `pick` works in the view's latest root, which can
   * be one update ahead of it. */
  root: SceneRoot
  /** Changes when the scene updates in place, so the outline follows a cover that is taken out of
   * the same root or put back. */
  sceneVersion?: number
  pick: SceneView['pick']
  enabled?: boolean
}

export function SceneSelection({ root, sceneVersion, pick, enabled = true }: SceneSelectionProps) {
  const camera = useThree((state) => state.camera)
  const raycaster = useThree((state) => state.raycaster)
  const scene = useThree((state) => state.scene)
  const domElement = useThree((state) => state.gl.domElement)
  const selection = useSelection()
  const surfaceSelection = useSurfaceSelection()
  const perceivedColor = usePerceivedColorStore()
  const selectedIds = useSelectionIds()
  const outlineGroup = useMemo(() => createSelectionOutlineGroup(), [])
  const requestFrame = useRequestFrame()

  useLayoutEffect(() => {
    scene.add(outlineGroup)
    return () => {
      scene.remove(outlineGroup)
    }
  }, [scene, outlineGroup])

  useLayoutEffect(() => {
    reconcileSelectionOutline(root, selectedIds, outlineGroup)
  }, [root, sceneVersion, selectedIds, outlineGroup])

  useEffect(() => {
    requestFrame()
  }, [selectedIds, requestFrame])

  const pointerDeps = useMemo<PointerSelectionDeps>(
    () => ({ domElement, camera, raycaster, pick, selection, surfaceSelection, perceivedColor }),
    [domElement, camera, raycaster, pick, selection, surfaceSelection, perceivedColor],
  )
  useScenePointerSelection(pointerDeps, enabled)

  return null
}
