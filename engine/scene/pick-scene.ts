import * as THREE from 'three'

import {
  GROUND_PICK_TIE_MM,
  worldToPlan,
  type ElementRef,
  type Point,
  type SurfaceRef,
} from '../../core'

import { isFadedForPicking } from './faded-for-picking'
import { isGroundPlane } from './ground-plane'
import { surfaceTableOf } from './wall-surface-table'

/** What one 3D click hits: the element to select and the surface to paint, from the same hit. */
export interface ScenePick {
  element: ElementRef | null
  surface: SurfaceRef | null
  /** Where the hit lies, in plan millimeters, or null when nothing was hit. */
  point: Point | null
}

export interface ScenePickAt {
  raycaster: THREE.Raycaster
  camera: THREE.Camera
  root: THREE.Object3D
  /** The pointer position in normalized device coordinates (each axis in [-1, 1]). */
  ndc: { x: number; y: number }
}

const NOTHING_PICKED: ScenePick = { element: null, surface: null, point: null }

/**
 * The hit that decides the pick among the hits that are not faded, nearest first. The
 * ground decides unless the next hit lies within GROUND_PICK_TIE_MM behind it, so a
 * floor slab coplanar with the lawn wins.
 */
function decidingHit(hits: THREE.Intersection[]): THREE.Intersection | undefined {
  const [nearest, next] = hits
  const groundTies =
    nearest !== undefined &&
    isGroundPlane(nearest.object) &&
    next !== undefined &&
    next.distance - nearest.distance <= GROUND_PICK_TIE_MM
  return groundTies ? next : nearest
}

/**
 * The surface ref carried on an object or its nearest ancestor (ADR-0056: a paintable
 * surface mesh carries `userData.surface`), or null when none does. A wall, the band
 * between two stories, and a ceiling that finish regions divide are not found this way; their
 * meshes carry a table of surface refs by material group and are resolved from the triangle hit.
 */
function surfaceRefOf(object: THREE.Object3D): SurfaceRef | null {
  return nearestUserData(object, 'surface') as SurfaceRef | null
}

/** The value under `key` in the user data of an object or its nearest ancestor that has one. */
function nearestUserData(object: THREE.Object3D, key: string): unknown {
  let current: THREE.Object3D | null = object
  while (current !== null) {
    const value: unknown = current.userData[key]
    if (value !== undefined && value !== null) {
      return value
    }
    current = current.parent
  }
  return null
}

/**
 * The surface one hit gives: a mesh with a surface table (a wall, a gable wall, a band, or a
 * ceiling that finish regions divide) reads it by the material group of the triangle hit, null
 * for a group that is not a paintable face; any other object reads the nearest
 * `userData.surface` on it or an ancestor.
 */
function surfaceOfHit(hit: THREE.Intersection): SurfaceRef | null {
  const table = surfaceTableOf(hit.object)
  if (table === undefined) {
    return surfaceRefOf(hit.object)
  }
  // `hit.face` is null for a line or point hit, which has no material group.
  const materialIndex = hit.face?.materialIndex
  return materialIndex === undefined ? null : (table[materialIndex] ?? null)
}

/**
 * The element one hit selects: the reference on the object or its nearest ancestor, or null
 * for a mesh that belongs to no element (the floor level group, the ground, a junction fill).
 */
function elementOfHit(hit: THREE.Intersection): ElementRef | null {
  return nearestUserData(hit.object, 'element') as ElementRef | null
}

/** Whether a hit on this object can decide a pick: not a drawing-aid line, not faded out. */
function isPickable(object: THREE.Object3D): boolean {
  return !(object instanceof THREE.Line) && !isFadedForPicking(object)
}

/**
 * The hit of the raycaster's ray on `root` that decides a click: the nearest hit on an object
 * that is not faded and not a drawing-aid line, where the ground loses a near tie.
 */
export function decidingSceneHit(
  raycaster: THREE.Raycaster,
  root: THREE.Object3D,
): THREE.Intersection | undefined {
  const hits = raycaster.intersectObject(root, true).filter((each) => isPickable(each.object))
  return decidingHit(hits)
}

/**
 * The nearest hit on an object that is not faded decides every field. The user sees
 * through a faded wall (and what fades with it), so the click is for what is behind it.
 * An edge-overlay or selection-outline line is a drawing aid, not a surface, so a click
 * passes through it.
 */
export function pickScene(raycaster: THREE.Raycaster, root: THREE.Object3D): ScenePick {
  const hit = decidingSceneHit(raycaster, root)
  if (hit === undefined) {
    return NOTHING_PICKED
  }
  return {
    element: elementOfHit(hit),
    surface: surfaceOfHit(hit),
    point: worldToPlan(hit.point),
  }
}

/** Sets the raycaster from a camera and a normalized-device-coordinate point, then picks. */
export function pickSceneAt({ raycaster, camera, root, ndc }: ScenePickAt): ScenePick {
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera)
  return pickScene(raycaster, root)
}
