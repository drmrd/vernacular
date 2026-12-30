import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Point } from '../../core'
import { armWalls, towards } from '../../core/topology/mixed-junction-test-support'
import { at, wallOf } from '../../core/topology/partition-end-test-support'
import { readPositions } from '../testing'
import {
  type Cut,
  DOOR,
  DOOR_FROM,
  DOOR_HEIGHT,
  DOOR_WIDTH,
  fillsOf,
  meshesFor,
  openingOn,
  WALL_MM,
} from './junction-opening-test-support'
import { isSolidAt, volumeOf } from './solid-probe-test-support'
import { roleTriangles } from './wall-winding-test-support'

const THICK = 450
/** The volume of a mesh and its expected value may differ by this share. */
const VOLUME_SHARE = 0.001

const fillVolume = (meshes: readonly THREE.Mesh[]): number =>
  fillsOf(meshes).reduce((sum, fill) => sum + volumeOf(fill), 0)

function expectVolume(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThan(expected * VOLUME_SHARE)
}

/** Three 450 mm walls at 0, 45, and 90 degrees; the openings are on the middle one. */
const SHARP = armWalls([
  [THICK, 0],
  [THICK, 45],
  [THICK, 90],
])
const MIDDLE = SHARP[1]!

/**
 * The fill holds one triangle of floor that no other wall covers, with its point 318.2 mm along
 * the middle wall and its base 543.2 mm along it, 450 mm wide.
 */
const CLEAR_FROM = 225 * Math.SQRT2
const CLEAR_AREA = 225 * 225
/** A heading just off the middle wall, so that no place lies under an edge along its center line. */
const BESIDE_CENTER = 46
/** Two places on that floor. */
const CLEAR_PLACES = [towards(BESIDE_CENTER, 340), towards(BESIDE_CENTER, 480)]

/** Whether the meshes are solid at each height, at each of the two places. */
const solidAtHeights = (meshes: readonly THREE.Mesh[], heights: readonly number[]) =>
  CLEAR_PLACES.map((place) => heights.map((height) => isSolidAt(meshes, place, height)))

const atBothPlaces = (solid: boolean[]) => CLEAR_PLACES.map(() => solid)

const solidFillVolume = () => fillVolume(meshesFor(SHARP))

describe('the 3D fill of a junction beside a door on a wall that ends there', () => {
  const build = () => meshesFor(SHARP, [openingOn(MIDDLE, DOOR)])

  it('leaves the doorway open below the head and stands above it', () => {
    const meshes = build()

    const solid = solidAtHeights(meshes, [20, 1000, 2000, 2060, 2420])

    expect(solid).toEqual(atBothPlaces([false, false, false, true, true]))
  })

  it('loses only the doorway and stays closed, its faces outward', () => {
    const volume = fillVolume(build())

    expectVolume(volume, solidFillVolume() - CLEAR_AREA * DOOR_HEIGHT)
  })
})

describe('the 3D fill of a junction beside a window with a sill', () => {
  const window: Cut = { ...DOOR, type: 'casement-window', sill: 900, height: 1200 }
  const build = () => meshesFor(SHARP, [openingOn(MIDDLE, window)])

  it('stands below the sill and above the head only', () => {
    const solid = solidAtHeights(build(), [500, 880, 920, 1500, 2080, 2120])

    expect(solid).toEqual(atBothPlaces([true, true, false, false, false, true]))
  })

  it('loses only the window and stays closed', () => {
    const volume = fillVolume(build())

    expectVolume(volume, solidFillVolume() - CLEAR_AREA * window.height)
  })
})

describe('the 3D fill of a junction beside a door as high as the wall', () => {
  const build = () => meshesFor(SHARP, [openingOn(MIDDLE, { ...DOOR, height: WALL_MM })])

  it('stands nowhere over the doorway', () => {
    const meshes = build()

    const solid = solidAtHeights(meshes, [20, 1000, 2420])

    expect(solid).toEqual(atBothPlaces([false, false, false]))
    expectVolume(fillVolume(meshes), solidFillVolume() - CLEAR_AREA * WALL_MM)
  })

  it('draws nothing above the wall', () => {
    const points = fillsOf(build()).flatMap((fill) => readPositions(fill.geometry))

    expect(Math.max(...points.map((point) => point.y))).toBe(WALL_MM)
  })
})

const ROUND_SILL = 800
const ROUND_HEIGHT = 1400
const RADIUS = DOOR_WIDTH / 2
const SPRING = ROUND_SILL + ROUND_HEIGHT - RADIUS
const STRIPS = 2000
/** The volume above the springing line may differ by this share, for the flat facets of the arc. */
const ARCH_SHARE = 0.01

/** The height of the round head over a place `along` the middle wall. */
const headOver = (along: number): number =>
  SPRING + Math.sqrt(RADIUS ** 2 - (along - DOOR_FROM - RADIUS) ** 2)

/** The volume of the round head over the clear floor, above the springing line. */
function archVolume(): number {
  const step = THICK / 2 / STRIPS
  return Array.from({ length: STRIPS }, (_, strip) => {
    const along = CLEAR_FROM + (strip + 0.5) * step
    const widthThere = 2 * (along - CLEAR_FROM)
    return (headOver(along) - SPRING) * widthThere * step
  }).reduce((sum, part) => sum + part, 0)
}

describe('the 3D fill of a junction beside a round-headed window', () => {
  const window: Cut = {
    ...DOOR,
    type: 'round-top-window',
    sill: ROUND_SILL,
    height: ROUND_HEIGHT,
  }
  const build = () => meshesFor(SHARP, [openingOn(MIDDLE, window)])

  it.each([340, 480])('follows the head of the window %s mm along the wall', (along) => {
    const meshes = build()
    const place = towards(BESIDE_CENTER, along)
    const head = headOver(along)

    const solid = [ROUND_SILL - 20, ROUND_SILL + 20, head - 15, head + 15].map((height) =>
      isSolidAt(meshes, place, height),
    )

    expect(solid).toEqual([true, false, false, true])
  })

  it('loses the void of the window and no more', () => {
    const volume = fillVolume(build())

    const belowSpring = CLEAR_AREA * (SPRING - ROUND_SILL)
    const expected = solidFillVolume() - belowSpring - archVolume()
    const standingAbove = CLEAR_AREA * (WALL_MM - SPRING) - archVolume()
    expect(Math.abs(volume - expected)).toBeLessThan(standingAbove * ARCH_SHARE)
  })
})

const THIN = 114
const THROUGH_THICK = 600
const WIDE_DOOR = 900
const RUN_MM = 3000
const OVER_RUN_MM = 2000
/** The fill of this T is the triangle (-57, -300), (57, -300), (0, 300). */
const T_FILL_AREA = (THIN * THROUGH_THICK) / 2
const ON_A_FACE_MM = 1

const through = wallOf('through', [at(-RUN_MM, 0), at(RUN_MM, 0)], THROUGH_THICK)
const THIN_STEM_T = [through, wallOf('stem', [at(0, -RUN_MM), at(0, 0)], THIN)]
/** Two places in the fill, one on each side of the stem's center line. */
const WEST: Point = at(-15, -150)
const EAST: Point = at(15, -150)

/** The `junction` and `top` faces of the fills whose middle lies inside the doorway from `west`. */
function facesInDoorway(meshes: readonly THREE.Mesh[], west: number): THREE.Vector3[] {
  const east = west + WIDE_DOOR
  return fillsOf(meshes)
    .flatMap((fill) => [...roleTriangles(fill, 'junction'), ...roleTriangles(fill, 'top')])
    .map(({ centroid }) => centroid)
    .filter(
      ({ x, y, z }) =>
        x > west + ON_A_FACE_MM &&
        x < east - ON_A_FACE_MM &&
        Math.abs(z) < THROUGH_THICK / 2 - ON_A_FACE_MM &&
        y < DOOR_HEIGHT - ON_A_FACE_MM,
    )
}

describe.each([
  { where: 'across the junction', west: -WIDE_DOOR / 2, westStands: false, share: 1 },
  { where: 'from the junction on', west: 0, westStands: true, share: 0.5 },
])('the 3D fill of a T beside a door on its through wall $where', ({ west, westStands, share }) => {
  const door: Cut = { ...DOOR, from: RUN_MM + west, width: WIDE_DOOR }
  const build = () => meshesFor(THIN_STEM_T, [openingOn(through, door)])

  it('leaves the doorway open up to the head and stands above it', () => {
    const meshes = build()

    const solid = [WEST, EAST].map((place) =>
      [20, 2000, 2060, 2420].map((height) => isSolidAt(meshes, place, height)),
    )

    const open = [false, false, true, true]
    expect(solid).toEqual([westStands ? [true, true, true, true] : open, open])
  })

  it('has no face inside the doorway and stays closed', () => {
    const meshes = build()

    const solidVolume = fillVolume(meshesFor(THIN_STEM_T))

    expect(facesInDoorway(meshes, west)).toEqual([])
    expectVolume(fillVolume(meshes), solidVolume - T_FILL_AREA * share * DOOR_HEIGHT)
  })
})

/** The through wall `long` shares the line of the shorter wall `over` on both sides of the stem. */
const long = wallOf('long', [at(-RUN_MM, 0), at(RUN_MM, 0)], THICK)
const over = wallOf('over', [at(-OVER_RUN_MM, 0), at(OVER_RUN_MM, 0)], THICK)
const SHARED_LINE_T = [long, over, wallOf('stem', [at(0, -RUN_MM), at(0, 0)], THIN)]
/** A place in the fill, east of the stem's center line. */
const IN_SHARED_FILL: Point = at(12, -150)

describe.each([
  { host: long, from: RUN_MM },
  { host: over, from: OVER_RUN_MM },
])('the 3D fill of a T beside a door on $host.id, where two walls share a line', (shared) => {
  it('is open over the doorway and stands above it', () => {
    const door = openingOn(shared.host, { ...DOOR, from: shared.from, width: WIDE_DOOR })
    const fills = fillsOf(meshesFor(SHARED_LINE_T, [door]))

    const solid = [1000, 2200].map((height) => isSolidAt(fills, IN_SHARED_FILL, height))

    expect(solid).toEqual([false, true])
  })
})

/** A T of thick walls, its stem toward plan north. */
const THICK_T = armWalls([
  [THICK, 180],
  [THICK, 90],
  [THICK, 0],
])

const fillPoints = (meshes: readonly THREE.Mesh[]) =>
  fillsOf(meshes).map((fill) => readPositions(fill.geometry))

const junctionKeys = (meshes: readonly THREE.Mesh[]) =>
  fillsOf(meshes).map((fill) => fill.userData.junctionKey as string)

describe('what the 3D fill of a junction keeps beside an opening', () => {
  it('is all of it where the door starts inside the through wall of a T', () => {
    const door = openingOn(THICK_T[1]!, { ...DOOR, from: 100 })

    const beside = fillPoints(meshesFor(THICK_T, [door]))

    expect(beside).toHaveLength(1)
    expect(beside).toEqual(fillPoints(meshesFor(THICK_T)))
  })

  it('is all of it where the opening lies far from the junction', () => {
    const door = openingOn(MIDDLE, { ...DOOR, from: 1500 })

    const beside = fillPoints(meshesFor(SHARP, [door]))

    expect(beside).toHaveLength(1)
    expect(beside).toEqual(fillPoints(meshesFor(SHARP)))
  })

  it('is one mesh per junction with the same key', () => {
    const beside = junctionKeys(meshesFor(SHARP, [openingOn(MIDDLE, DOOR)]))

    expect(beside).toHaveLength(1)
    expect(beside).toEqual(junctionKeys(meshesFor(SHARP)))
  })
})

/**
 * Junctions where the wall of the door covers a corner of another wall, and a place in that corner.
 * The door is on the first wall, from the junction on.
 */
const COVERED_CORNERS = [
  {
    walls: '114 mm walls at 30 and 60 degrees',
    place: at(84.137, -3.281),
    arms: [
      [114, 30],
      [114, 60],
    ],
  },
  {
    walls: '114 and 300 mm walls at 150 and 300 degrees',
    place: at(125.137, 22.281),
    arms: [
      [114, 150],
      [300, 300],
    ],
  },
  {
    walls: '114 and 300 mm walls at 30 and 90 degrees',
    place: at(110.137, 12.281),
    arms: [
      [114, 30],
      [300, 90],
    ],
  },
] as const

describe.each(COVERED_CORNERS)(
  'the 3D walls beside a door on a 114 mm wall with $walls',
  ({ place, arms }) => {
    const walls = armWalls([[114, 0], ...arms])

    it('keeps the corner of the other wall standing below the head of the door', () => {
      const door = openingOn(walls[0]!, { ...DOOR, from: 0 })

      const solid = [meshesFor(walls), meshesFor(walls, [door])].map((meshes) =>
        [20, 1000, 2000].map((height) => isSolidAt(meshes, place, height)),
      )

      expect(solid).toEqual([
        [true, true, true],
        [true, true, true],
      ])
    })
  },
)
