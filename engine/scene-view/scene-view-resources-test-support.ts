import * as THREE from 'three'

import { linePath } from '../../core'
import { isCacheHeld } from '../scene/dispose-object'
import { horizontalWall, WALL_LENGTH } from '../scene/wall-test-support'
import { squareRoomNode } from './element-builder-test-support'
import type { SceneView, SceneViewInput } from './scene-view'
import type { SceneResourceCounts } from './scene-resource-counts'
import { GROUND_FLOOR_ID, floorNode, graphOf } from './scene-view-test-support'

const MOVED_Y_MM = 500
export const NO_RESOURCES: SceneResourceCounts = { geometries: 0, materials: 0, textures: 0 }

export const groundFloor = () => floorNode(GROUND_FLOOR_ID, 0)
export const wallAt = (y: number) =>
  horizontalWall({
    floorId: GROUND_FLOOR_ID,
    path: linePath({ x: 0, y }, { x: WALL_LENGTH, y }),
  })
export const graphA = () => graphOf([groundFloor()], { walls: [wallAt(0)] })
export const graphB = () => graphOf([groundFloor()], { walls: [wallAt(MOVED_Y_MM)] })
export const graphC = () =>
  graphOf([groundFloor()], {
    walls: [wallAt(MOVED_Y_MM)],
    rooms: [{ ...squareRoomNode(), floorId: GROUND_FLOOR_ID }],
  })

/** Draws each input in turn, with `frameDrawn` after it. */
export function show(view: SceneView, inputs: SceneViewInput[]): void {
  for (const input of inputs) {
    view.update(input)
    view.frameDrawn()
  }
}

export function geometriesIn(root: THREE.Object3D): Set<THREE.BufferGeometry> {
  const found = new Set<THREE.BufferGeometry>()
  root.traverse((object) => {
    const { geometry } = object as Partial<THREE.Mesh>
    if (geometry !== undefined && !isCacheHeld(geometry)) found.add(geometry)
  })
  return found
}

/** Remembers every geometry a view's root has held and how often each was disposed. */
export function watchGeometries(view: SceneView) {
  const disposals = new Map<THREE.BufferGeometry, number>()
  const watch = (geometry: THREE.BufferGeometry) => {
    disposals.set(geometry, 0)
    geometry.addEventListener('dispose', () =>
      disposals.set(geometry, (disposals.get(geometry) ?? 0) + 1),
    )
  }
  return {
    look() {
      for (const geometry of geometriesIn(view.root)) if (!disposals.has(geometry)) watch(geometry)
    },
    /** The geometries seen so far that the root no longer holds. */
    retired(): THREE.BufferGeometry[] {
      const shown = geometriesIn(view.root)
      return [...disposals.keys()].filter((geometry) => !shown.has(geometry))
    },
    all: () => [...disposals.keys()],
    disposalsOf: (geometry: THREE.BufferGeometry) => disposals.get(geometry) ?? 0,
  }
}

export function updateAndLook(
  view: SceneView,
  watcher: ReturnType<typeof watchGeometries>,
  input: SceneViewInput,
) {
  view.update(input)
  watcher.look()
}
