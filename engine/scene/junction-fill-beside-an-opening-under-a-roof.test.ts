import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { linePath, type Point, type RoofPoint } from '../../core'
import { armWalls, towards } from '../../core/topology/mixed-junction-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { readPositions } from '../testing'

import { edgeOverlayLines } from './edge-overlay-lines-test-support'
import { DOOR, DOOR_HEIGHT, fillsOf, openingOn, WALL_MM } from './junction-opening-test-support'
import { isSolidAt, volumeOf } from './solid-probe-test-support'
import { buildFloorWalls } from './wall-builder'
import { horizontalWall, meshesOf } from './wall-test-support'
import { UNDER_THE_ROOF } from './wall-top-cut-test-support'

const THICK = 450
/** The volume of a mesh and its expected value may differ by this share. */
const VOLUME_SHARE = 0.001
const NEAR_MM = 0.01
/** A roof reaches this far past the junction on each side. */
const REACH = 3000

/** Three 450 mm walls at 0, 45, and 90 degrees; the door is on the middle one. */
const WALLS = armWalls([
  [THICK, 0],
  [THICK, 45],
  [THICK, 90],
])
const DOORWAY = openingOn(WALLS[1]!, DOOR)
/** The part of the fill in the doorway: a triangle from 318.2 to 543.2 mm along the middle wall. */
const DOORWAY_AREA = 225 * 225
const DOORWAY_FROM = 225 * Math.SQRT2
/** Two places in that part, just off the middle wall so that they lie under no edge. */
const PLACES = [towards(46, 340), towards(46, 480)]

type RoofHeight = (point: Point) => number

/** One piece of roof between two distances along the middle wall, square to that wall. */
function roofPiece(from: number, to: number, roof: RoofHeight): RoofPoint[] {
  const half = Math.SQRT1_2
  const corner = (along: number, across: number): RoofPoint => {
    const point = { x: (along - across) * half, y: (along + across) * half }
    return { ...point, height: roof(point) }
  }
  return [corner(from, -REACH), corner(to, -REACH), corner(to, REACH), corner(from, REACH)]
}

const whole = (roof: RoofHeight): RoofPoint[][] => [roofPiece(-REACH, REACH, roof)]
const level = (height: number): RoofPoint[][] => whole(() => height)
const alongTheMiddle = ({ x, y }: Point): number => (x + y) * Math.SQRT1_2

function fillsUnder(topCut: RoofPoint[][], openings = [DOORWAY]): THREE.Mesh[] {
  const walls = WALLS.map((wall) =>
    horizontalWall({
      id: `wall:${wall.id}`,
      path: linePath(wall.start, wall.end),
      thickness: wall.thickness,
      height: WALL_MM,
      topCut,
    }),
  )
  const materials = new NeutralMaterialProvider()
  return fillsOf(meshesOf(buildFloorWalls({ walls, openings, materials })))
}

const volume = (fills: readonly THREE.Mesh[]): number =>
  fills.reduce((sum, fill) => sum + volumeOf(fill), 0)

/** Whether the fills are solid at each height, at each of the two places in the doorway. */
const solidInTheDoorway = (fills: readonly THREE.Mesh[], heights: readonly number[]) =>
  PLACES.map((place) => heights.map((height) => isSolidAt(fills, place, height)))

const named = ({ x, y }: Point): string => `${x.toFixed(1)}, ${y.toFixed(1)}`

/** The level lines that the edge overlay draws at a height on the fills under a cut, by their ends. */
const levelLines = (topCut: RoofPoint[][], height: number): string[] =>
  fillsUnder(topCut)
    .flatMap((fill) => edgeOverlayLines(fill))
    .filter(({ from, to }) => [from, to].every((end) => Math.abs(end.height - height) < NEAR_MM))
    .map(({ from, to }) => [named(from), named(to)].sort().join(' to '))
    .sort()

function expectVolume(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThan(expected * VOLUME_SHARE)
}

describe('the 3D fill of a junction beside a door under a roof above the head', () => {
  const ROOF_MM = 2200

  it('stands from the head up to the roof', () => {
    const fills = fillsUnder(level(ROOF_MM))

    const solid = solidInTheDoorway(fills, [1000, 2060, ROOF_MM - 10, ROOF_MM + 10])

    const upToTheRoof = [false, true, true, false]
    expect(solid).toEqual([upToTheRoof, upToTheRoof])
  })

  it('loses only the doorway and stays closed', () => {
    const cut = level(ROOF_MM)

    expectVolume(volume(fillsUnder(cut)), volume(fillsUnder(cut, [])) - DOORWAY_AREA * DOOR_HEIGHT)
  })

  it('draws no line along the roof and keeps the lines along the head', () => {
    const cut = level(ROOF_MM)

    expect(levelLines(cut, ROOF_MM - UNDER_THE_ROOF)).toEqual([])
    const uncut = levelLines([], DOOR_HEIGHT)
    expect(uncut.length).toBeGreaterThan(0)
    expect(levelLines(cut, DOOR_HEIGHT)).toEqual(uncut)
  })
})

describe('the 3D fill of a junction beside a door that is higher than the roof', () => {
  const ROOF_MM = 1900

  it('stands nowhere over the doorway', () => {
    const cut = level(ROOF_MM)
    const fills = fillsUnder(cut)

    const solid = solidInTheDoorway(fills, [20, 1000, ROOF_MM - 10, ROOF_MM + 10, 2060, 2420])

    const open = [false, false, false, false, false, false]
    expect(solid).toEqual([open, open])
    const doorway = DOORWAY_AREA * (ROOF_MM - UNDER_THE_ROOF)
    expectVolume(volume(fills), volume(fillsUnder(cut, [])) - doorway)
  })
})

describe('the 3D fill of a junction beside a door under a roof that falls along the wall', () => {
  /** The roof passes the wall tops before the doorway and the head of the door inside it. */
  const FALL = 3
  const HEAD_AT = 430
  const roof: RoofHeight = (point) => DOOR_HEIGHT + FALL * (HEAD_AT - alongTheMiddle(point))

  it('ends at the roof before the head and is open past it', () => {
    const fills = fillsUnder(whole(roof))
    const overNear = roof(PLACES[0]!)

    const solid = solidInTheDoorway(fills, [2000, 2060, overNear - 10, overNear + 10])

    expect(solid).toEqual([
      [false, true, true, false],
      [false, false, false, false],
    ])
  })

  it('has no corner above the roof', () => {
    const above = fillsUnder(whole(roof))
      .flatMap((fill) => readPositions(fill.geometry))
      .filter(({ x, y, z }) => y > roof({ x, y: -z }) + NEAR_MM)

    expect(above).toEqual([])
  })

  it('loses the doorway under the roof and no more', () => {
    const cut = whole(roof)
    const strips = 1000
    const step = THICK / 2 / strips
    const doorway = Array.from({ length: strips }, (_, strip) => {
      const inside = (strip + 0.5) * step
      const roofThere = DOOR_HEIGHT + FALL * (HEAD_AT - DOORWAY_FROM - inside) - UNDER_THE_ROOF
      return Math.min(DOOR_HEIGHT, roofThere) * 2 * inside * step
    }).reduce((sum, part) => sum + part, 0)

    expectVolume(volume(fillsUnder(cut)), volume(fillsUnder(cut, [])) - doorway)
  })
})

describe('the 3D fill of a junction beside a door with a roof over a part of it', () => {
  const EDGE_AT = 420
  const ROOF_MM = 2200

  it('stands up to the roof on one side of its edge and to the wall tops on the other', () => {
    const fills = fillsUnder([roofPiece(EDGE_AT, REACH, () => ROOF_MM)])

    const solid = solidInTheDoorway(fills, [2000, 2060, ROOF_MM - 10, ROOF_MM + 10, 2420])

    expect(solid).toEqual([
      [false, true, true, true, true],
      [false, true, true, false, false],
    ])
  })
})
