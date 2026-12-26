import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  deriveSceneGraph,
  moveWallEndpoint,
  type OpeningSceneNode,
  type Project,
} from '../../core'
import { projectDispatcher } from '../../core/commands/testing/sample-results'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import { centeredOpening, horizontalWall, meshesOf } from './wall-test-support'
import { roleTriangles, type WorldTriangle } from './wall-winding-test-support'

const THICKNESS = 114
const HALF = THICKNESS / 2
const LENGTH = 4000
const STORY = 2438
const WINDOW_WIDTH = 900
const ON_PLANE_MM = 0.01
/** Areas in mm² agree to within 5: the vertices are single-precision floats. */
const AREA_DIGITS = -1

type Axis = 'x' | 'y'

/** One wall along +x from the origin, `height` high, with its openings, as built. */
function lone(height: number, openings: OpeningSceneNode[]): THREE.Mesh[] {
  const walls = [horizontalWall({ height, thickness: THICKNESS })]
  const materials = new NeutralMaterialProvider()
  return meshesOf(buildFloorWalls({ walls, openings, materials }))
}

function opening(at: number, over: Partial<OpeningSceneNode>): OpeningSceneNode {
  return centeredOpening({ center: { x: at, y: 0 }, hostThickness: THICKNESS, ...over })
}

function windowAt(at: number, over: Partial<OpeningSceneNode> = {}): OpeningSceneNode {
  const shape = { type: 'double-hung-window', width: WINDOW_WIDTH, height: 1200, sillHeight: 900 }
  return opening(at, { id: `opening:${at}`, ...shape, ...over })
}

const trianglesOf = (meshes: readonly THREE.Mesh[], role: string): WorldTriangle[] =>
  meshes.flatMap((mesh) => roleTriangles(mesh, role))

const onPlane = (triangles: readonly WorldTriangle[], axis: Axis | 'z', value: number) =>
  triangles.filter(({ corners }) =>
    corners.every((corner) => Math.abs(corner[axis] - value) < ON_PLANE_MM),
  )

const areaOf = (triangles: readonly WorldTriangle[]): number =>
  triangles.reduce((sum, { corners: [a, b, c] }) => sum + new THREE.Triangle(a, b, c).getArea(), 0)

/** The areas of the two long faces. The end caps draw with a face role too, off these planes. */
const faceAreas = (meshes: readonly THREE.Mesh[]) => ({
  interior: areaOf(onPlane(trianglesOf(meshes, 'interiorFace'), 'z', -HALF)),
  exterior: areaOf(onPlane(trianglesOf(meshes, 'exteriorFace'), 'z', HALF)),
})

const bothFaces = (area: number) => ({
  interior: expect.closeTo(area, AREA_DIGITS) as number,
  exterior: expect.closeTo(area, AREA_DIGITS) as number,
})

const revealArea = (meshes: readonly THREE.Mesh[]) => areaOf(trianglesOf(meshes, 'reveal'))
const topArea = (meshes: readonly THREE.Mesh[]) => areaOf(trianglesOf(meshes, 'top'))

const highestPoint = (meshes: readonly THREE.Mesh[]) =>
  Math.max(...meshes.map((mesh) => new THREE.Box3().setFromObject(mesh).max.y))

describe('a door whose head reaches or passes the top of the wall', () => {
  const WALL_TOP = 2000
  const DOOR_WIDTH = 813
  const OPEN_STRIP = DOOR_WIDTH * WALL_TOP

  it.each([
    ['passes', 2032],
    ['touches', WALL_TOP],
    ['misses by a rounding error', WALL_TOP - 1e-7],
  ])('cuts both faces and the top cap open where the head %s the top', (_, height) => {
    const meshes = lone(WALL_TOP, [opening(2000, { width: DOOR_WIDTH, height })])

    expect(faceAreas(meshes)).toEqual(bothFaces(LENGTH * WALL_TOP - OPEN_STRIP))
    expect(topArea(meshes)).toBeCloseTo((LENGTH - DOOR_WIDTH) * THICKNESS, AREA_DIGITS)
    expect(revealArea(meshes)).toBeCloseTo(2 * WALL_TOP * THICKNESS, AREA_DIGITS)
    expect(highestPoint(meshes)).toBeCloseTo(WALL_TOP)
  })
})

describe('a window whose head passes the top of the wall', () => {
  const SILL = 1200
  const CUT_HEIGHT = STORY - SILL

  it('cuts it off at the top, with a sill and two jambs', () => {
    const meshes = lone(STORY, [windowAt(2000, { height: 1500, sillHeight: SILL })])

    expect(faceAreas(meshes)).toEqual(bothFaces(LENGTH * STORY - WINDOW_WIDTH * CUT_HEIGHT))
    expect(topArea(meshes)).toBeCloseTo((LENGTH - WINDOW_WIDTH) * THICKNESS, AREA_DIGITS)
    const lined = (WINDOW_WIDTH + 2 * CUT_HEIGHT) * THICKNESS
    expect(revealArea(meshes)).toBeCloseTo(lined, AREA_DIGITS)
    expect(highestPoint(meshes)).toBeCloseTo(STORY)
  })
})

describe('a window that lies wholly above the top of the wall', () => {
  it.each([
    ['starts at the top', STORY],
    ['starts over the top', STORY + 200],
  ])('leaves the wall whole when its sill %s', (_, sillHeight) => {
    const meshes = lone(STORY, [windowAt(2000, { sillHeight })])

    expect(faceAreas(meshes)).toEqual(bothFaces(LENGTH * STORY))
    expect(topArea(meshes)).toBeCloseTo(LENGTH * THICKNESS, AREA_DIGITS)
    expect(trianglesOf(meshes, 'reveal')).toEqual([])
    expect(highestPoint(meshes)).toBeCloseTo(STORY)
  })
})

/** The area of the part of a triangle that lies at or below `height`. */
function areaBelow({ corners }: WorldTriangle, height: number): number {
  const kept = corners.flatMap((from, index) => {
    const to = corners[(index + 1) % corners.length]!
    const inside = from.y <= height ? [from] : []
    if (from.y <= height === to.y <= height) return inside
    return [...inside, from.clone().lerp(to, (height - from.y) / (to.y - from.y))]
  })
  return kept.slice(2).reduce((sum, corner, index) => {
    return sum + new THREE.Triangle(kept[0], kept[index + 1], corner).getArea()
  }, 0)
}

describe('a round-top window whose crown passes the top of the wall', () => {
  const round = () => windowAt(2000, { type: 'round-top-window', height: 1500, sillHeight: 1200 })

  it('cuts from each face only the part of its void below the top', () => {
    const uncut = trianglesOf(lone(3000, [round()]), 'interiorFace')
    const expected = onPlane(uncut, 'z', -HALF).reduce((sum, t) => sum + areaBelow(t, STORY), 0)

    const meshes = lone(STORY, [round()])

    expect(faceAreas(meshes)).toEqual(bothFaces(expected))
    expect(highestPoint(meshes)).toBeCloseTo(STORY)
  })

  it('lines no reveal along the top and caps the wall up to the arc', () => {
    const meshes = lone(STORY, [round()])

    expect(onPlane(trianglesOf(meshes, 'reveal'), 'y', STORY)).toEqual([])
    // The semicircle of radius 450 springs at 2250, so at 2438 it is this wide.
    const openAtTop = 2 * Math.sqrt(450 ** 2 - (STORY - 2250) ** 2)
    const cap = (LENGTH - openAtTop) * THICKNESS
    expect(Math.abs(topArea(meshes) - cap)).toBeLessThan(10 * THICKNESS)
  })
})

/** A 5000 wall with two windows at 3000 and 4300, then shortened from its end to 2500. */
function shortenedHouse(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const walls = [createWall({ x: 0, y: 0 }, { x: 5000, y: 0 }, { id: 'w', thickness: THICKNESS })]
  const openings = [3000, 4300].map((position) =>
    createOpening({ type: 'double-hung-window', hostWallId: 'w', position, width: WINDOW_WIDTH }),
  )
  project.floors = [{ ...createFloor('Ground', { id: 'g', walls }), openings }]
  projectDispatcher(project).dispatch(moveWallEndpoint('g', 'w', 'end', { x: 2500, y: 0 }))
  return project
}

describe('a wall shortened until two of its windows stand on one spot', () => {
  it('is cut by one hole as wide as one window, centered at 2050', () => {
    const { walls, openings } = deriveSceneGraph(shortenedHouse())
    const materials = new NeutralMaterialProvider()
    const meshes = meshesOf(buildFloorWalls({ walls, openings, materials }))
    const wallTop = walls[0]!.height!
    const { height } = openings[0]!

    expect(faceAreas(meshes)).toEqual(bothFaces(2500 * wallTop - WINDOW_WIDTH * height))
    // Sill, head, and the jamb at 1600. The other jamb is the end of the wall.
    const lined = (2 * WINDOW_WIDTH + height) * THICKNESS
    expect(revealArea(meshes)).toBeCloseTo(lined, AREA_DIGITS)
    const jamb = onPlane(trianglesOf(meshes, 'reveal'), 'x', 2050 - WINDOW_WIDTH / 2)
    expect(areaOf(jamb)).toBeCloseTo(height * THICKNESS, AREA_DIGITS)
  })
})

describe('two windows of one wall that overlap or share a jamb', () => {
  it.each([
    ['overlap in part', 1500, 1400],
    ['share a jamb', 1900, 1800],
  ])('are cut as one hole when they %s', (_, secondAt, holeWidth) => {
    const meshes = lone(STORY, [windowAt(1000), windowAt(secondAt)])

    expect(faceAreas(meshes)).toEqual(bothFaces(LENGTH * STORY - holeWidth * 1200))
    const lined = (2 * holeWidth + 2 * 1200) * THICKNESS
    expect(revealArea(meshes)).toBeCloseTo(lined, AREA_DIGITS)
  })
})

describe('a window clear of the wall edges and of other openings', () => {
  it('keeps a whole top cap and a reveal on all four of its edges', () => {
    const meshes = lone(STORY, [windowAt(2000)])

    expect(faceAreas(meshes)).toEqual(bothFaces(LENGTH * STORY - WINDOW_WIDTH * 1200))
    expect(topArea(meshes)).toBeCloseTo(LENGTH * THICKNESS, AREA_DIGITS)
    const lined = (2 * WINDOW_WIDTH + 2 * 1200) * THICKNESS
    expect(revealArea(meshes)).toBeCloseTo(lined, AREA_DIGITS)
    expect(trianglesOf(meshes, 'reveal')).toHaveLength(8)
  })
})
