import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  createOpening,
  deriveSceneGraph,
  exteriorRegionRef,
  patternTreatment,
  surfaceKey,
  type SurfaceRef,
} from '../../core'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../../core/bay/bay-house-test-support'
import {
  STORY,
  cladWalls,
  clicked,
  eastward,
  houseWithSouthTurned,
  northward,
  paintOn,
  seen,
  southward,
  trianglesOf,
  westward,
  type DrawnTriangle,
  type Look,
} from './outdoor-wall-faces-test-support'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { buildFloorWalls } from './wall-builder'
import { worldAt } from './wall-winding-test-support'

const faceOf = (wallId: string, side: 'left' | 'right'): SurfaceRef => ({
  kind: 'wall-face',
  wallId,
  side,
})

/** The name of the material of one face of a wall that draws `ref`, or else the side itself. */
const drawsOn = (wallId: string, side: 'left' | 'right', ref = faceOf(wallId, side)) =>
  materialNameOf(side === 'left' ? 'interiorFace' : 'exteriorFace', ref)

/** The house is 8000 by 6000 mm, with walls 150 mm thick. */
const HALF_WALL_MM = 75
const EAST_MM = 8000
const OUTSIDE_SOUTH = northward(1000, -HALF_WALL_MM)
const INSIDE_SOUTH = southward(1000, HALF_WALL_MM)

/** The south wall as drawn and drawn the other way, with the side that looks out of each. */
const SOUTH_WALLS = [
  { drawn: 'as drawn', floor: houseFloor(), out: 'right', room: 'left' },
  { drawn: 'the other way', floor: houseWithSouthTurned(), out: 'left', room: 'right' },
] as const

describe.each(SOUTH_WALLS)('the faces of a house wall $drawn', ({ floor, out, room }) => {
  const region = exteriorRegionRef('south', out)
  const whole = faceOf('south', out)

  it.each([
    ['the region entry over the story and side entries', [region, STORY, whole], region],
    ['the story entry over the side entry', [STORY, whole], STORY],
    ['the side entry when it is the only one', [whole], whole],
    ['the region surface when nothing is painted', [], region],
  ])('draws on the outdoor face %s', (_, entries, drawn) => {
    const group = cladWalls(floor, { paint: paintOn(...entries) })

    expect(seen(group, OUTSIDE_SOUTH).material).toBe(drawsOn('south', out, drawn))
  })

  it('clads the outdoor face with the story entry, and not the room face', () => {
    const group = cladWalls(floor, { paint: paintOn(STORY) })

    expect(seen(group, OUTSIDE_SOUTH).material).toBe(drawsOn('south', out, STORY))
    expect(seen(group, INSIDE_SOUTH).material).toBe(drawsOn('south', room))
  })

  it('gives a story pattern the coordinates that the same pattern has on the whole side', () => {
    const [story, side] = [STORY, whole].map((ref) =>
      seen(patternedWalls(floor, ref), OUTSIDE_SOUTH),
    )

    expect(story!.material).toBe(drawsOn('south', out, STORY))
    expect(side!.uv, 'coordinates of the side entry').toBeDefined()
    expect(story!.uv?.toArray()).toEqual(side!.uv!.toArray())
  })
})

const PLACEMENT = {
  tileSize: { width: 500, height: 250 },
  rotationDeg: 30,
  floorElevation: 0,
}

/** The walls with a pattern stored on `ref`, and an image laid on that surface alone. */
function patternedWalls(floor: ReturnType<typeof houseFloor>, ref: SurfaceRef) {
  const key = surfaceKey(ref)
  const materials = new RecordingProvider((_, asked) =>
    asked !== undefined && surfaceKey(asked) === key ? PLACEMENT : undefined,
  )
  const paint = { [key]: patternTreatment('slate', 200, [colorFromHex('#556677')]) }
  return cladWalls(floor, { paint, materials })
}

describe('the story entry of another floor', () => {
  it('draws nothing on an outdoor face', () => {
    const upper: SurfaceRef = { kind: 'story-exterior', floorId: 'upper' }
    const group = cladWalls(houseFloor(), { paint: paintOn(upper) })

    expect(seen(group, OUTSIDE_SOUTH).material).toBe(
      drawsOn('south', 'right', exteriorRegionRef('south', 'right')),
    )
  })
})

/** The house with a door and a window in its south wall. */
function houseWithOpenings() {
  const door = createOpening({
    type: 'single-swing-door',
    hostWallId: 'south',
    position: 2000,
    width: 900,
    height: 2000,
  })
  const window = createOpening({
    type: 'double-hung-window',
    hostWallId: 'south',
    position: 5500,
    width: 1000,
    height: 1000,
    sillHeight: 900,
  })
  return houseFloor([], { openings: [door, window] })
}

const AROUND_THE_OPENINGS = [
  { place: 'beside the door', x: 500, height: 1300 },
  { place: 'above the door', x: 2000, height: 2350 },
  { place: 'between the openings', x: 3800, height: 1300 },
  { place: 'below the window', x: 5500, height: 450 },
  { place: 'above the window', x: 5500, height: 2300 },
]

describe('a clad wall with a door and a window', () => {
  it.each(AROUND_THE_OPENINGS)('clads only the outdoor face $place', ({ x, height }) => {
    const group = cladWalls(houseWithOpenings(), { paint: paintOn(STORY) })

    const outside = seen(group, northward(x, -HALF_WALL_MM, height))
    const inside = seen(group, southward(x, HALF_WALL_MM, height))

    expect(outside.material).toBe(drawsOn('south', 'right', STORY))
    expect(inside.material).toBe(drawsOn('south', 'left'))
  })

  it('keeps the neutral look on the reveals and the tops', () => {
    const group = cladWalls(houseWithOpenings(), { paint: paintOn(STORY) })

    const names = new Set(trianglesOf(group).map(({ material }) => material))

    expect([...names].filter((name) => /^(reveal|top)\|/.test(name)).sort()).toEqual([
      'reveal|',
      'top|',
    ])
    expect(names).toContain(drawsOn('south', 'right', STORY))
  })
})

/** The house with a room against its east wall, nearer the south end. */
function houseWithNeighbor() {
  const walls = [
    ...houseWalls(),
    houseWall('neighbor-south', { x: EAST_MM, y: 500 }, { x: 10_000, y: 500 }),
    houseWall('neighbor-east', { x: 10_000, y: 500 }, { x: 10_000, y: 2500 }),
    houseWall('neighbor-north', { x: 10_000, y: 2500 }, { x: EAST_MM, y: 2500 }),
  ]
  return houseFloor([], { walls })
}

describe('a wall with a neighbor room along part of its side', () => {
  it('clads the pieces beside the neighbor, and not the covered piece', () => {
    const group = cladWalls(houseWithNeighbor(), { paint: paintOn(STORY) })
    const at = (y: number) => seen(group, westward(EAST_MM + HALF_WALL_MM, y)).material

    expect(at(250)).toBe(drawsOn('east', 'right', STORY))
    expect(at(1500)).toBe(drawsOn('east', 'right'))
    expect(at(4250)).toBe(drawsOn('east', 'right', STORY))
  })
})

/** The house with a partition stub from its south wall and a wall that stands free. */
function houseWithInnerWalls() {
  const walls = [
    ...houseWalls(),
    houseWall('stub', { x: 4000, y: 0 }, { x: 4000, y: 3000 }),
    houseWall('screen', { x: 1000, y: 3000 }, { x: 3000, y: 3000 }),
  ]
  return houseFloor([], { walls })
}

const INNER_FACES: [string, 'left' | 'right', Look][] = [
  ['stub', 'left', eastward(4000 - HALF_WALL_MM, 1500)],
  ['stub', 'right', westward(4000 + HALF_WALL_MM, 1500)],
  ['screen', 'right', northward(2000, 3000 - HALF_WALL_MM)],
  ['screen', 'left', southward(2000, 3000 + HALF_WALL_MM)],
]

describe('a partition stub and a free-standing wall in a room', () => {
  it.each(INNER_FACES)('leave the %s unclad on its %s face', (wallId, side, look) => {
    const group = cladWalls(houseWithInnerWalls(), { paint: paintOn(STORY) })

    expect(seen(group, look).material).toBe(drawsOn(wallId, side))
  })
})

const OVER_THE_HEAD_MM = 2400
/** Starts inside the bay, past its front wall, to see the outer face of the band. */
const FROM_THE_BAY: Look = {
  from: { x: 4000, y: -300 },
  toward: { x: 0, y: 1 },
  height: OVER_THE_HEAD_MM,
}

describe('the band over a bay', () => {
  it('draws the whole side on both faces, between clad pieces of its wall', () => {
    const floor = houseFloor([southBay({ headHeight: 2200 })])
    const group = cladWalls(floor, { paint: paintOn(STORY) })

    expect(seen(group, OUTSIDE_SOUTH).material).toBe(drawsOn('south', 'right', STORY))
    expect(seen(group, FROM_THE_BAY).material).toBe(drawsOn('south', 'right'))
    expect(seen(group, southward(4000, HALF_WALL_MM, OVER_THE_HEAD_MM)).material).toBe(
      drawsOn('south', 'left'),
    )
  })
})

const AREA_TOLERANCE_MM2 = 1
const PLANE_TOLERANCE_MM = 0.5
const JUNCTION_REACH_MM = 100

/** Whether the triangle has an area, lies in the outer face of the south wall, and nears `x`. */
function liesAcross({ corners }: DrawnTriangle, x: number): boolean {
  const planeZ = worldAt({ x: 0, y: -HALF_WALL_MM }, 0).z
  const [a, b, c] = corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3]
  const xs = corners.map((corner) => corner.x)
  return (
    new THREE.Triangle(a, b, c).getArea() > AREA_TOLERANCE_MM2 &&
    corners.every((corner) => Math.abs(corner.z - planeZ) < PLANE_TOLERANCE_MM) &&
    Math.min(...xs) < x + JUNCTION_REACH_MM &&
    Math.max(...xs) > x - JUNCTION_REACH_MM
  )
}

describe('a tee on a clad wall', () => {
  it('leaves no unclad patch in the outdoor face across the junction', () => {
    const walls = [...houseWalls(), houseWall('partition', { x: 4000, y: 0 }, { x: 4000, y: 6000 })]
    const group = cladWalls(houseFloor([], { walls }), { paint: paintOn(STORY) })

    const across = trianglesOf(group).filter((triangle) => liesAcross(triangle, 4000))

    expect(across.length).toBeGreaterThan(0)
    expect(new Set(across.map(({ material }) => material))).toEqual(
      new Set([drawsOn('south', 'right', STORY)]),
    )
  })
})

describe.each(SOUTH_WALLS)('a click on a house wall $drawn', ({ floor, out, room }) => {
  it.each([
    ['nothing is painted', []],
    ['the story entry draws it', [STORY]],
    ['the side entry draws it', [faceOf('south', out)]],
  ])('picks the outdoor face of the wall when %s', (_, entries) => {
    const group = cladWalls(floor, { paint: paintOn(...entries) })

    expect(clicked(group, OUTSIDE_SOUTH).surface).toEqual(exteriorRegionRef('south', out))
  })

  it('picks the whole side of the wall on its room face', () => {
    const group = cladWalls(floor, { paint: paintOn(STORY) })

    expect(clicked(group, INSIDE_SOUTH).surface).toEqual(faceOf('south', room))
  })
})

describe('a click beside, above, and below a door and a window', () => {
  it.each(AROUND_THE_OPENINGS)('picks the outdoor face $place', ({ x, height }) => {
    const group = cladWalls(houseWithOpenings())

    const picked = clicked(group, northward(x, -HALF_WALL_MM, height))

    expect(picked.surface).toEqual(exteriorRegionRef('south', 'right'))
  })
})

describe('a click along a wall with a neighbor room on part of its side', () => {
  const picked = (look: Look) => clicked(cladWalls(houseWithNeighbor()), look).surface

  it.each([250, 4250])('picks the outdoor face beside the neighbor, at y %i', (y) => {
    expect(picked(westward(EAST_MM + HALF_WALL_MM, y))).toEqual(exteriorRegionRef('east', 'right'))
  })

  it('picks the whole side from both rooms where the wall stands between them', () => {
    expect(picked(westward(EAST_MM + HALF_WALL_MM, 1500))).toEqual(faceOf('east', 'right'))
    expect(picked(eastward(EAST_MM - HALF_WALL_MM, 1500))).toEqual(faceOf('east', 'left'))
  })
})

describe('a click on a wall that stands inside a room', () => {
  it.each(INNER_FACES)('picks the whole side of the %s on its %s face', (wallId, side, look) => {
    const group = cladWalls(houseWithInnerWalls())

    expect(clicked(group, look).surface).toEqual(faceOf(wallId, side))
  })
})

describe('a click on the band over a bay', () => {
  it('picks the whole side from the bay and from the room', () => {
    const group = cladWalls(houseFloor([southBay({ headHeight: 2200 })]))
    const picked = (look: Look) => clicked(group, look).surface

    expect(picked(FROM_THE_BAY)).toEqual(faceOf('south', 'right'))
    expect(picked(southward(4000, HALF_WALL_MM, OVER_THE_HEAD_MM))).toEqual(faceOf('south', 'left'))
  })
})

describe('walls built with no outdoor faces', () => {
  it('draw the whole side on every face, whatever the story entry', () => {
    const { walls, openings } = deriveSceneGraph(houseProject(houseFloor()))
    const group = buildFloorWalls({ walls, openings, materials: new RecordingProvider() })
    group.updateMatrixWorld(true)

    expect(seen(group, OUTSIDE_SOUTH).material).toBe(drawsOn('south', 'right'))
    expect(seen(group, INSIDE_SOUTH).material).toBe(drawsOn('south', 'left'))
  })
})
