import * as THREE from 'three'

import {
  createChimney,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  type Floor,
  type Project,
  type SceneGraph,
} from '../../core'
import { sampleRoof, SAMPLE_PITCH } from '../../core/roof/roof-samples-test-support'
import { BUILTIN_ELEMENT_BUILDERS, createSceneView, type SceneView } from '../../engine'
import { builtObjects } from '../../engine/scene-view/scene-view-test-support'

export const GROUND_ID = 'ground'
export const UPPER_ID = 'upper'
export const BASEMENT_ID = 'basement'
export const UPPER_ELEVATION_MM = 3000
const BASEMENT_ELEVATION_MM = -2400
const STACK_ID = 'stack'
const STACK_POSITION = { x: 5000, y: 3000 }
const WALL_LENGTH_MM = 4000
const LONGER_WALL_LENGTH_MM = 5000

export interface HouseOptions {
  roof?: boolean
  stack?: boolean
}

function wallOn(id: string, length = WALL_LENGTH_MM) {
  return createWall({ x: 0, y: 0 }, { x: length, y: 0 }, { id })
}

function emptyProject(): Project {
  return createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
}

/**
 * Floors at 0 and 3000 with a wall each, a hip roof on the upper floor, and a stack through
 * both floors that rises through the roof. `roof` and `stack` default to present.
 */
export function houseProject({ roof = true, stack = true }: HouseOptions = {}): Project {
  const ground = createFloor('Ground', {
    id: GROUND_ID,
    elevation: 0,
    walls: [wallOn('ground-wall')],
  })
  const upper = createFloor('Upper', {
    id: UPPER_ID,
    elevation: UPPER_ELEVATION_MM,
    walls: [wallOn('upper-wall')],
  })
  return {
    ...emptyProject(),
    floors: [ground, roof ? { ...upper, roofs: [sampleRoof()] } : upper],
    ...(stack
      ? {
          chimneys: [
            createChimney({ id: STACK_ID, position: STACK_POSITION, baseFloorId: GROUND_ID }),
          ],
        }
      : {}),
  }
}

/** A basement below grade with a hip roof on it and a stack that rises from it past the ground floor. */
export function basementProject(): Project {
  const basement = {
    ...createFloor('Basement', { id: BASEMENT_ID, elevation: BASEMENT_ELEVATION_MM }),
    roofs: [sampleRoof()],
  }
  return {
    ...emptyProject(),
    floors: [basement, createFloor('Ground', { id: GROUND_ID, elevation: 0 })],
    chimneys: [createChimney({ id: STACK_ID, position: STACK_POSITION, baseFloorId: BASEMENT_ID })],
  }
}

function onFloor(project: Project, floorId: string, edit: (floor: Floor) => Floor): Project {
  return {
    ...project,
    floors: project.floors.map((floor) => (floor.id === floorId ? edit(floor) : floor)),
  }
}

/** The project with the wall of the ground floor longer; every other object is shared with it. */
export function withLongerGroundWall(project: Project): Project {
  return onFloor(project, GROUND_ID, (floor) => ({
    ...floor,
    walls: [wallOn('ground-wall', LONGER_WALL_LENGTH_MM)],
  }))
}

/** The project with a hip roof on the upper floor; every other object is shared with it. */
export function withRoof(project: Project): Project {
  return onFloor(project, UPPER_ID, (floor) => ({ ...floor, roofs: [sampleRoof()] }))
}

/** The project with a steeper roof; every other object is shared with it. */
export function withSteeperRoof(project: Project): Project {
  return onFloor(project, UPPER_ID, (floor) => ({
    ...floor,
    roofs: (floor.roofs ?? []).map((roof) => ({ ...roof, pitch: SAMPLE_PITCH * 2 })),
  }))
}

export function graphOfProject(project: Project): SceneGraph {
  return deriveSceneGraph(project)
}

/** A view of the built-in builders, updated with the graph and its frame drawn. */
export function shownView(graph: SceneGraph): SceneView {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  showOn(view, graph)
  return view
}

export function showOn(view: SceneView, graph: SceneGraph): void {
  view.update({ graph, edgeOverlay: false, showRoof: true })
  view.frameDrawn()
}

/** The built objects of one element kind under `parent`, in scene order. */
export function objectsOfKind(parent: THREE.Object3D, kind: string): THREE.Object3D[] {
  return builtObjects(parent).filter((object) => object.userData.element.kind === kind)
}

/** The built objects of every kind but the given ones, in scene order. */
export function objectsOtherThan(root: THREE.Object3D, kinds: string[]): THREE.Object3D[] {
  return builtObjects(root).filter((object) => !kinds.includes(object.userData.element.kind))
}

export function meshesOf(object: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) meshes.push(child)
  })
  return meshes
}

/** The lowest and highest world height the object draws. */
export function worldHeightsOf(root: THREE.Object3D, object: THREE.Object3D) {
  root.updateWorldMatrix(false, true)
  const box = new THREE.Box3().setFromObject(object)
  return { bottom: box.min.y, top: box.max.y }
}

/** Whether both lists hold the very same objects in the same order. */
export function sameObjects(
  first: readonly THREE.Object3D[],
  second: readonly THREE.Object3D[],
): boolean {
  return first.length === second.length && first.every((object, index) => object === second[index])
}

/** Whether `ancestor` holds `object` at any depth. */
export function holds(ancestor: THREE.Object3D, object: THREE.Object3D): boolean {
  for (let parent = object.parent; parent !== null; parent = parent.parent) {
    if (parent === ancestor) return true
  }
  return false
}
