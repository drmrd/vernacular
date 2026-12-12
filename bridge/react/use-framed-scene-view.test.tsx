import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, act, cleanup } from '@testing-library/react'

import { planToWorld } from '../../core'
import type { FramedScene } from '../../engine'
import { PerspectiveCamera, Raycaster } from '../../engine/testing'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import {
  expectEveryGeometryDisposedOnce,
  expectNoneDisposed,
  mergedTrackers,
  trackResources,
} from './dispose-tracking-test-support'
import { HEIGHT_MM } from './partitioned-floor-test-support'
import { commitSelectionAt } from './scene-selection'
import { useFramedScene, type FramedSceneState } from './use-framed-scene'
import { FLOOR_ID, framedSceneEnvironment } from './use-framed-scene-test-support'

vi.mock('./use-ground-texture', () => ({
  useGroundTexture: () => ({ status: 'failed' }),
}))

// The hook holds one scene view for its whole life: an edge overlay flip rebuilds the scene the
// view shows, a click picks through the view, and an unmount frees everything the view built.

afterEach(cleanup)

const MOVED_PARTITION_X_MM = 4000
// The partition of the shared floor stands at this x, so the left room lies at or left of it.
const PARTITION_X_MM = 3000
const LEFT_ROOM_CENTRE = { x: PARTITION_X_MM / 2, y: HEIGHT_MM / 2 }
const BELOW_CEILING_MM = 1000
const CANVAS_SIZE = 200
const CANVAS_CENTER = CANVAS_SIZE / 2

type HookResult = { current: FramedSceneState }
type Detach = () => void

async function flushMicrotasks(): Promise<void> {
  await act(async () => {})
}

// Plays the renderer's React root drawing a frame of the scene, as the keyed primitive does.
function attach(result: HookResult, scene: FramedScene = result.current.framed): Detach {
  let detach: Detach = () => {}
  act(() => {
    detach = result.current.onSceneAttached(scene)
  })
  return detach
}

function stubCanvas(): HTMLCanvasElement {
  return {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: CANVAS_SIZE, height: CANVAS_SIZE }),
  } as unknown as HTMLCanvasElement
}

function centreClick(): PointerEvent {
  return {
    clientX: CANVAS_CENTER,
    clientY: CANVAS_CENTER,
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
  } as unknown as PointerEvent
}

// A camera under the ceiling of the left room, looking straight down at its floor.
function cameraOverLeftRoomFloor(): PerspectiveCamera {
  const centre = planToWorld(LEFT_ROOM_CENTRE, 0)
  const camera = new PerspectiveCamera(50, 1, 1, 100000)
  camera.position.set(centre.x, BELOW_CEILING_MM, centre.z)
  camera.lookAt(centre.x, 0, centre.z)
  camera.updateMatrixWorld(true)
  return camera
}

describe('useFramedScene over one scene view', () => {
  it('keeps one pick across an edge overlay flip, and frees the old geometry after the next drawn frame', async () => {
    const { wrapper } = framedSceneEnvironment()
    const { result } = renderHook(() => useFramedScene(), { wrapper })
    const pick = result.current.pick
    const before = result.current.framed.root
    const old = trackResources(before)
    const detach = attach(result)

    act(() => result.current.toggleEdgeOverlay())
    await flushMicrotasks()

    expect(pick).toEqual(expect.any(Function))
    expect(result.current.pick).toBe(pick)
    expect(result.current.framed.root).not.toBe(before)
    expectNoneDisposed(old)

    detach()
    attach(result)

    expectEveryGeometryDisposedOnce(old)
  })

  it('selects the room under a click and targets its floor through the pick of the mounted scene', async () => {
    const env = framedSceneEnvironment()
    const { result } = renderHook(() => useFramedScene(), { wrapper: env.wrapper })
    act(() => result.current.toggleEdgeOverlay())
    await flushMicrotasks()
    attach(result)
    result.current.framed.root.updateMatrixWorld(true)
    const leftRoom = env.session
      .getSceneGraph()
      .rooms.find((room) => room.polygon.every((point) => point.x <= PARTITION_X_MM))
    const selection = createSelectionStore()
    const surfaceSelection = createSurfaceSelectionStore()

    commitSelectionAt(centreClick(), {
      domElement: stubCanvas(),
      camera: cameraOverLeftRoomFloor(),
      raycaster: new Raycaster(),
      pick: result.current.pick,
      selection,
      surfaceSelection,
    })

    expect(leftRoom).toBeDefined()
    expect(selection.getSelectedIds()).toEqual(new Set([leftRoom?.id]))
    expect(surfaceSelection.getActiveSurface()).toEqual({ kind: 'floor', floorId: FLOOR_ID })
  })

  it('frees every geometry the view built once when it unmounts', async () => {
    const env = framedSceneEnvironment()
    const { result, unmount } = renderHook(() => useFramedScene(), { wrapper: env.wrapper })
    const built = [trackResources(result.current.framed.root)]
    let detach = attach(result)

    act(() => env.movePartitionTo(MOVED_PARTITION_X_MM))
    await flushMicrotasks()
    built.push(trackResources(result.current.framed.root))
    detach()
    detach = attach(result)

    act(() => result.current.toggleEdgeOverlay())
    await flushMicrotasks()
    built.push(trackResources(result.current.framed.root))
    detach()
    attach(result)

    unmount()
    await flushMicrotasks()

    expectEveryGeometryDisposedOnce(mergedTrackers(built))
  })
})
