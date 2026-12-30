import type * as THREE from 'three'

import { createSceneGraphDeriver, type Floor, type Opening, type Project } from '../../core'
import { houseFloor, houseProject } from '../../core/bay/bay-house-test-support'
import { projectDispatcher } from '../../core/commands/testing/sample-results'
import {
  cladding,
  stoneStory,
  storyPaint,
  windowWith as sampleWindow,
} from '../../core/scene/opening-stones-test-support'
import { meshesOf, worldBoxOf } from '../scene/opening-motion-test-support'
import { OPENING_STONE_PART_KEY } from '../scene/opening-stone-builder'
import { builtObjectFor, inputOf, viewWith } from './scene-view-test-support'

export const STONE_STORY = stoneStory()
export const CLAPBOARD_STORY = storyPaint(cladding('clapboard'))

/** A window 1000 by 1200 with its bottom 900 above the floor, on the south wall at 4000. */
export function windowWith(changes: Partial<Opening> = {}): Opening {
  return sampleWindow({ position: 4000, ...changes })
}

/** The invented house of 8000 by 6000 mm with these openings. */
export function houseWith(...openings: Opening[]): Floor {
  return houseFloor([], { openings })
}

/** A story on screen, drawn again after each command or change of paint. */
export function onScreen(floor: Floor, paint?: Project['paint']) {
  const project = houseProject(floor)
  const derive = createSceneGraphDeriver()
  const view = viewWith()
  const show = (shown = paint) => {
    const graph = derive(project)
    view.update(inputOf(graph, { paint: shown }))
    view.root.updateMatrixWorld(true)
    return graph
  }
  return { view, graph: show(), show, dispatcher: projectDispatcher(project) }
}

/** The object that the opening builder built for an opening of a straight wall. */
export function objectOf(root: THREE.Object3D, openingId = 'w'): THREE.Object3D {
  const object = builtObjectFor(root, { kind: 'opening', id: openingId })
  if (object === undefined) throw new Error(`No object for the opening ${openingId}`)
  return object
}

/** The fill group of an opening, by the name that the motion of its leaf looks up. */
export function fillGroupOf(root: THREE.Object3D, openingId = 'w'): THREE.Object3D {
  const group = root.getObjectByName(`opening:${openingId}`)
  if (group === undefined) throw new Error(`No fill group for the opening ${openingId}`)
  return group
}

export const partOf = (object: THREE.Object3D): unknown => object.userData[OPENING_STONE_PART_KEY]

export function stonesUnder(object: THREE.Object3D): THREE.Mesh[] {
  return meshesOf(object).filter((mesh) => partOf(mesh) !== undefined)
}

/** The world height of the top of the lintel over an opening. */
export function lintelTop(root: THREE.Object3D, openingId = 'w'): number {
  const lintel = stonesUnder(objectOf(root, openingId)).find((mesh) => partOf(mesh) === 'lintel')
  if (lintel === undefined) throw new Error(`No lintel over the opening ${openingId}`)
  return worldBoxOf(lintel).max.y
}
