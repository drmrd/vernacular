import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo } from 'react'

import {
  type ElementRef,
  type Project,
  type SceneGraph,
  storyExteriorOf,
  storyExteriorRef,
  storyHasCladding,
  surfaceKey,
  type SurfaceRef,
  WALL_NODE_PREFIX,
  wholeSurfaceOf,
} from '../../core'
import {
  createSelectionOutlineGroup,
  pickSceneAt,
  reconcileSelectionOutline,
  type SceneRoot,
  type ScenePick,
  type SceneView,
} from '../../engine'
import type { PerceivedColorStore } from '../perceived-color/perceived-color-store'
import { CLICK_TOLERANCE_PX, isClick, pointerNdc, type PointerPoint } from './pointer-click'
import { roomWallsClickTarget } from './room-walls-click-target'
import { useRequestFrame } from './use-request-frame'
import { useEditorSession } from './editor-session-context'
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
  /** The scene and the paint at the click. Without it every story counts as clad, and a click on a
   * wall in a room targets the side that was hit. */
  readScene?: () => { graph: SceneGraph; paint: Project['paint'] }
}

type WallFaceRef = Extract<SurfaceRef, { kind: 'wall-face' }>

// The first click on a roof paints the whole roof. A click on the already selected roof keeps the
// picked plane while the covering or a part of it is the target, or while nothing is, and paints the
// whole roof otherwise. A gable side and the trim are whole surfaces, so any click on them keeps them.
// A porch is often already selected by its deck when the user reaches for its roof, so being selected
// is not enough to aim at one plane of the roof (ADR-0301).
function paintTargetFor(
  surface: SurfaceRef,
  { element, point }: Pick<ScenePick, 'element' | 'point'>,
  deps: PointerSelectionDeps,
): SurfaceRef {
  if (surface.kind === 'wall-face') {
    return surface.region === 'exterior'
      ? outdoorFaceTarget(surface, element, deps)
      : wholeSideTarget(surface, { element, point }, deps)
  }
  const whole = wholeSurfaceOf(surface)
  const alreadySelected = element !== null && deps.selection.isSelected(element)
  return alreadySelected && isTargetWithin(whole, deps.surfaceSelection.getActiveSurface())
    ? surface
    : whole
}

/** Whether the paint target is the whole surface or a part of it, or there is no target. */
function isTargetWithin(whole: SurfaceRef, active: SurfaceRef | null): boolean {
  return active === null || surfaceKey(wholeSurfaceOf(active)) === surfaceKey(whole)
}

function isOnlySelected(
  element: ElementRef,
  selection: PointerSelectionDeps['selection'],
): boolean {
  return selection.isSelected(element) && selection.getSelectedIds().size === 1
}

// A click on a wall in a room starts on the walls of that room. The side that was hit stays the
// target when the place of the hit or the scene is not known.
function wholeSideTarget(
  surface: WallFaceRef,
  { element, point }: Pick<ScenePick, 'element' | 'point'>,
  { selection, surfaceSelection, readScene }: PointerSelectionDeps,
): SurfaceRef {
  if (element === null || point === null || readScene === undefined) return surface
  const click = {
    surface,
    element,
    point,
    isOnlySelected: isOnlySelected(element, selection),
    active: surfaceSelection.getActiveSurface(),
  }
  return roomWallsClickTarget(click, readScene())
}

// A click on the one selected wall or bay narrows the target to the face that was hit; one of
// several selected walls counts as not selected. Any other click goes to the whole story while the
// story has no cladding, and to the face that was hit once it has.
function outdoorFaceTarget(
  surface: WallFaceRef,
  element: ElementRef | null,
  { selection, readScene }: PointerSelectionDeps,
): SurfaceRef {
  const isNarrowed = element !== null && isOnlySelected(element, selection)
  const bareStory = isNarrowed ? undefined : bareStoryOf(surface.wallId, readScene)
  return bareStory ?? surface
}

// The outside of the story that a wall stands on, while that story has no cladding, so the first
// cladding goes to the whole story.
function bareStoryOf(
  wallId: string,
  readScene: PointerSelectionDeps['readScene'],
): SurfaceRef | undefined {
  if (readScene === undefined) return undefined
  const { graph, paint } = readScene()
  const wall = graph.walls.find((candidate) => candidate.id === `${WALL_NODE_PREFIX}${wallId}`)
  if (wall === undefined || storyHasCladding(paint, storyExteriorOf(graph, wall.floorId))) {
    return undefined
  }
  return storyExteriorRef(wall.floorId)
}

// Picks the entity under the release point and writes the shared selection: a modifier
// click toggles, a plain click selects, and a click on empty space clears. A click on a
// surface also sets the active paint target, so it stays consistent across the 2D plan and
// the 3D model (ADR-0056). The target can be wider than the face that was hit: a first click
// on an outdoor face of a story with no cladding targets the story, and one on a wall in a room
// targets the walls of that room. The perceived-color sample is still asked for the face that
// was hit, and a pick with no surface clears the readout.
export function commitSelectionAt(event: PointerEvent, deps: PointerSelectionDeps): void {
  const { domElement, camera, raycaster, pick, selection, surfaceSelection, perceivedColor } = deps
  const ndc = pointerNdc(event, domElement)
  const { element, surface, point } = pick({ raycaster, camera, ndc })
  if (surface === null) {
    perceivedColor?.clear()
  } else {
    surfaceSelection.select(paintTargetFor(surface, { element, point }, deps))
    // The readout is an optional enhancement to click-to-select, not a required
    // dependency of it, so selection must keep working when no store is mounted
    // (isolated tests and any host that skips the perceived-color provider).
    perceivedColor?.requestSample(surface, ndc)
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
  const session = useEditorSession()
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
    () => ({
      domElement,
      camera,
      raycaster,
      pick,
      selection,
      surfaceSelection,
      perceivedColor,
      readScene: () => ({ graph: session.getSceneGraph(), paint: session.getProject().paint }),
    }),
    [domElement, camera, raycaster, pick, selection, surfaceSelection, perceivedColor, session],
  )
  useScenePointerSelection(pointerDeps, enabled)

  return null
}
