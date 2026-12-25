import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  deriveSceneGraph,
  type Point,
  type Project,
  type Wall,
} from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import { meshesOf } from './wall-test-support'
import { roleTriangles, worldAt, worldDirection } from './wall-winding-test-support'

const START = { x: 137.3, y: -55.1 }
const THICKNESS = 114
const CORNER_THICKNESS = 300
const WINDOW_WIDTH = 900
const WINDOW_HEIGHT = 1200
const WINDOW_AREA = WINDOW_WIDTH * WINDOW_HEIGHT
const STORY = 2438
const ON_PLANE_MM = 0.01
/** Areas in mm² agree to within 5: the vertices are single-precision floats. */
const AREA_DIGITS = -1

/** The unit plan direction `degrees` from the x axis. */
const heading = (degrees: number): Point => ({
  x: Math.cos((degrees * Math.PI) / 180),
  y: Math.sin((degrees * Math.PI) / 180),
})

const stepFrom = (from: Point, degrees: number, distance: number): Point => ({
  x: from.x + heading(degrees).x * distance,
  y: from.y + heading(degrees).y * distance,
})

/** Wall `w` leaves {@link START} at `degrees`; windows stand at the stored `positions`. */
function house(walls: Wall[], positions: readonly number[], width = WINDOW_WIDTH): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const openings = positions.map((position) =>
    createOpening({ type: 'double-hung-window', hostWallId: 'w', position, width }),
  )
  project.floors = [{ ...createFloor('Ground', { id: 'g', walls }), openings }]
  return project
}

const turnedWall = (degrees: number, length: number, thickness: number): Wall =>
  createWall(START, stepFrom(START, degrees, length), { id: 'w', thickness })

/**
 * What wall `w` of the built house draws: the area of each long face, and of all
 * reveals. The end caps draw with a face role too, so a face is read off its plane.
 */
function areasOfTurnedWall(project: Project, degrees: number) {
  const { walls, openings } = deriveSceneGraph(project)
  const group = buildFloorWalls({ walls, openings, materials: new NeutralMaterialProvider() })
  group.updateMatrixWorld(true)
  const meshes = meshesOf(group).filter((mesh) => mesh.userData.entityId === 'wall:w')
  const along = heading(degrees)
  const across = worldDirection({ x: -along.y, y: along.x })
  const origin = worldAt(START, 0)
  const halfThickness = walls.find((wall) => wall.id === 'wall:w')!.thickness / 2
  const offset = (corner: THREE.Vector3) => corner.clone().sub(origin).dot(across)
  const areaOf = (role: string, onFaceOnly: boolean) =>
    meshes
      .flatMap((mesh) => roleTriangles(mesh, role))
      .filter(({ corners }) => {
        if (!onFaceOnly) return true
        const first = offset(corners[0]!)
        if (Math.abs(Math.abs(first) - halfThickness) > ON_PLANE_MM) return false
        return corners.every((corner) => Math.abs(offset(corner) - first) < ON_PLANE_MM)
      })
      .reduce((sum, { corners: [a, b, c] }) => sum + new THREE.Triangle(a, b, c).getArea(), 0)
  return {
    interior: areaOf('interiorFace', true),
    exterior: areaOf('exteriorFace', true),
    reveal: areaOf('reveal', false),
  }
}

const closeTo = (area: number) => expect.closeTo(area, AREA_DIGITS) as number

describe('a window kept at an end of a shortened wall that is not parallel to an axis', () => {
  const LENGTH = 2500
  const STORED_PAST_THE_END = 4000

  it.each([
    ['end', 12, STORED_PAST_THE_END],
    ['start', 35, 0],
  ])('is cut from both faces of a lone wall at its %s', (_, degrees, stored) => {
    const project = house([turnedWall(degrees, LENGTH, THICKNESS)], [stored])

    const { interior, exterior } = areasOfTurnedWall(project, degrees)

    const cut = closeTo(LENGTH * STORY - WINDOW_AREA)
    expect({ interior, exterior }).toEqual({ interior: cut, exterior: cut })
  })

  it.each([
    { end: 'end', stored: STORED_PAST_THE_END, length: LENGTH, width: WINDOW_WIDTH },
    { end: 'start', stored: 0, length: LENGTH, width: WINDOW_WIDTH },
    { end: 'end', stored: 9000, length: 4500, width: 600 },
  ])('is cut from both faces up to the miter of a corner on its $end, $length long', (row) => {
    const { end, stored, length, width } = row
    const degrees = 35
    const wall = turnedWall(degrees, length, CORNER_THICKNESS)
    const corner = end === 'end' ? wall.end : wall.start
    const next = createWall(corner, stepFrom(corner, degrees + 90, 2000), {
      id: 'next',
      thickness: CORNER_THICKNESS,
    })

    const areas = areasOfTurnedWall(house([wall, next], [stored], width), degrees)

    // Each face ends where the miter puts it, half a wall short of the corner inside
    // and past it outside, and so does its hole.
    const faceUpToMiter = (reach: number) =>
      closeTo((length + reach) * STORY - (width + reach) * WINDOW_HEIGHT)
    const lined = (2 * width + WINDOW_HEIGHT) * CORNER_THICKNESS
    expect(areas).toEqual({
      interior: faceUpToMiter(-CORNER_THICKNESS / 2),
      exterior: faceUpToMiter(CORNER_THICKNESS / 2),
      reveal: closeTo(lined),
    })
  })
})

describe('windows that share a jamb on a wall that is not parallel to an axis', () => {
  it.each([
    ['two windows', [1000, 1900]],
    ['three windows, the middle one stored last,', [1000, 2800, 1900]],
  ])('%s are cut as one hole, with no reveal between them', (_, positions) => {
    const LENGTH = 4000
    const project = house([turnedWall(70, LENGTH, THICKNESS)], positions)

    const areas = areasOfTurnedWall(project, 70)

    const face = closeTo(LENGTH * STORY - positions.length * WINDOW_AREA)
    const holeWidth = positions.length * WINDOW_WIDTH
    const lined = 2 * (holeWidth + WINDOW_HEIGHT) * THICKNESS
    expect(areas).toEqual({ interior: face, exterior: face, reveal: closeTo(lined) })
  })
})

describe('a window where a second wall in the same line begins to overlap its host', () => {
  const LENGTH = 5000
  const OVERLAP_FROM = 2500

  // A jamb at that point is closed by the end of the stretch beside it: no reveal there.
  it.each([
    { window: 'with its right jamb at that point', degrees: 11, stored: 2050, linedJambs: 1 },
    { window: 'with its left jamb at that point', degrees: 16, stored: 2950, linedJambs: 1 },
    { window: 'that crosses that point', degrees: 16, stored: 2600, linedJambs: 2 },
  ])('is cut once, $window, at $degrees degrees', ({ degrees, stored, linedJambs }) => {
    const overlapping = createWall(
      stepFrom(START, degrees, OVERLAP_FROM),
      stepFrom(START, degrees, OVERLAP_FROM + 4000),
      { id: 'n', thickness: THICKNESS },
    )
    const walls = [turnedWall(degrees, LENGTH, THICKNESS), overlapping]

    const areas = areasOfTurnedWall(house(walls, [stored]), degrees)

    const face = closeTo(LENGTH * STORY - WINDOW_AREA)
    const lined = (2 * WINDOW_WIDTH + linedJambs * WINDOW_HEIGHT) * THICKNESS
    expect(areas).toEqual({ interior: face, exterior: face, reveal: closeTo(lined) })
  })
})
