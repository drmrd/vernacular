import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { deriveSceneGraph, elementKey, type Project } from '../../core'
import {
  ONE_ROOM,
  houseUnder,
  upperRoomAt,
  type UpperLine,
} from '../../core/scene/outer-wall-faces-test-support'
import { readPositions } from '../testing'
import { TWO_WALLS_IN_LINE, houseWithOriel, sceneOfHouse } from './room-band-wall-face-test-support'
import { createSelectionOutlineGroup, reconcileSelectionOutline } from './selection-outline'

// The band between two stories is the foot of the wall above it, so the outline of a selected
// wall or bay traces it, and the outline of the room leaves it to the wall.

const UPPER_FLOOR_Y = 3000
const ON_THE_FLOOR_MM = 0.5
const VERTICES_PER_LINE = 2
const MIDDLE = { x: 500, y: 500 }

/** Each line segment of the outline of the selection, its ends in world space. */
function outlineOf(project: Project, selected: string): THREE.Vector3[][] {
  const { root } = sceneOfHouse(project)
  const group = createSelectionOutlineGroup()
  reconcileSelectionOutline(root, new Set([selected]), group)
  group.updateMatrixWorld(true)
  return (group.children as THREE.LineSegments[]).flatMap(({ geometry, matrixWorld }) => {
    const ends = readPositions(geometry).map(({ x, y, z }) =>
      new THREE.Vector3(x, y, z).applyMatrix4(matrixWorld),
    )
    return Array.from({ length: ends.length / VERTICES_PER_LINE }, (_, index) =>
      ends.slice(index * VERTICES_PER_LINE, (index + 1) * VERTICES_PER_LINE),
    )
  })
}

/** The west end, the two ends of the front, and the east end of the outer faces of the bay. */
const OUTER_CORNERS_OF_THE_ORIEL = ['2769,-75', '3369,-675', '4631,-675', '5231,-75']
/** The sides of the window in the front facet, which only the outline of that facet draws. */
const SIDES_OF_THE_FRONT_WINDOW = ['3550,-675', '4450,-675']

const isUnderTheFloor = (end: THREE.Vector3) => end.y < UPPER_FLOOR_Y - ON_THE_FLOOR_MM
const isOverTheFloor = (end: THREE.Vector3) => end.y > UPPER_FLOOR_Y + ON_THE_FLOOR_MM

/** The plan places, in whole millimeters, of the upright lines with an end on that side. */
function uprights(
  lines: readonly THREE.Vector3[][],
  isOnThatSide: (end: THREE.Vector3) => boolean,
): string[] {
  return lines
    .filter(([from, to]) => Math.abs(from!.y - to!.y) > ON_THE_FLOOR_MM)
    .filter((ends) => ends.some(isOnThatSide))
    .map(([from]) => `${Math.round(from!.x)},${Math.round(0 - from!.z)}`)
    .sort()
}

const roomKeyOf = (project: Project) =>
  elementKey(upperRoomAt(deriveSceneGraph(project), MIDDLE).element)

describe('the selection outline of a wall of an upper story', () => {
  it('traces the band under it, and no band of another wall', () => {
    const lines = outlineOf(houseUnder(ONE_ROOM), elementKey({ kind: 'wall', id: 'upper-0' }))

    expect(uprights(lines, isUnderTheFloor)).toEqual(['-100,-100', '3100,-100'])
  })
})

describe('the selection outline of a bay of an upper story', () => {
  it('traces the facets and the band under them', () => {
    const lines = outlineOf(houseWithOriel(), elementKey({ kind: 'bay', id: 'bay-1' }))

    expect(lines.some((ends) => ends.every(isUnderTheFloor))).toBe(true)
    expect(uprights(lines, isOverTheFloor)).toEqual(
      expect.arrayContaining([...OUTER_CORNERS_OF_THE_ORIEL, ...SIDES_OF_THE_FRONT_WINDOW]),
    )
  })
})

describe('the selection outline of an upper room', () => {
  it.each([
    ['one room', ONE_ROOM],
    ['two walls in line', TWO_WALLS_IN_LINE],
  ])('leaves the band to the walls, and draws no upright in it, for %s', (_name, lines) => {
    const project = houseUnder(lines)

    const outline = outlineOf(project, roomKeyOf(project))

    expect(outline.length).toBeGreaterThan(0)
    expect(uprights(outline, isUnderTheFloor)).toEqual([])
  })

  it('keeps the part of the band that stands under no wall face', () => {
    const atTwoThicknesses: UpperLine[] = [
      [0, 0, 1500, 0],
      [1500, 0, 3000, 0, 400],
      ...ONE_ROOM.slice(1),
    ]
    const project = houseUnder(atTwoThicknesses)

    const outline = outlineOf(project, roomKeyOf(project))

    expect(uprights(outline, isUnderTheFloor)).toEqual(['1500,-100', '1500,-200'])
  })
})
