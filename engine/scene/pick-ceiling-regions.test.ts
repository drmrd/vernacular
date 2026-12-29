import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { roomSurfaceRef, type Point } from '../../core'
import { sceneOnce } from '../testing'

import { borderHouse, roomsOf } from './ceiling-regions-test-support'
import { pickedNames } from './pick-names-test-support'
import { worldAt } from './wall-winding-test-support'

const EYE_MM = 1000
/** A point under each side of the border of 450 mm in the left room. */
const IN_THE_BORDER: Point[] = [
  { x: 300, y: 3000 },
  { x: 3700, y: 3000 },
  { x: 2000, y: 300 },
  { x: 2000, y: 5700 },
]
const BESIDE_THE_BORDER: Point = { x: 2000, y: 3000 }

/** The house with a border as the view draws it, and what a look straight up names in it. */
function borderOnScreen() {
  const { project, region } = borderHouse()
  const { graph, left } = roomsOf(project)
  const { root } = sceneOnce(graph, { paint: project.paint, finishRegions: project.finishRegions })
  root.updateMatrixWorld(true)
  const pickAbove = (point: Point) => {
    const up = new THREE.Vector3(0, 1, 0)
    return pickedNames(new THREE.Raycaster(worldAt(point, EYE_MM), up), root)
  }
  return { region, left, pickAbove }
}

describe('a pick on a ceiling with a border region', () => {
  it('gives the room, with the region on its border and the ceiling beside it', () => {
    const { region, left, pickAbove } = borderOnScreen()

    const beside = pickAbove(BESIDE_THE_BORDER)
    const onBorder = IN_THE_BORDER.map(pickAbove)

    const ceiling = roomSurfaceRef('room-ceiling', left)
    expect(beside).toEqual({ element: left.element, surface: ceiling })
    expect(onBorder).toEqual(IN_THE_BORDER.map(() => ({ element: left.element, surface: region })))
  })
})
