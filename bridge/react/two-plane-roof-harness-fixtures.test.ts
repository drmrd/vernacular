import { describe, expect, it } from 'vitest'
import {
  nodesOf,
  roofKind,
  type RoofLineKind,
  type RoofSceneNode,
  type SceneGraph,
} from '../../core'
import { HARNESS_FIXTURES } from './harness-fixtures'

// The invented house of the scene `two-plane-roof-house`: a two-story main block, 9000 by 7000 mm,
// whose mansard roof on the upper floor (elevation 3000, plate 2700 above it) has the Victorian
// row of the two-plane presets (pitch 3, break 2400 mm, flat deck above), and a one-story wing,
// 4000 by 4000 mm, on the south side, centered on the main block, whose gambrel roof has the
// Colonial row (pitch 1.5, break 1500 mm, pitch above 0.6) and whose ridge runs north into the
// main block. Both roofs have a 400 mm overhang.
const SCENE_KEY = 'two-plane-roof-house'
const MAIN_ROOF_ID = 'main-mansard'
const WING_ROOF_ID = 'wing-gambrel'
const UPPER_FLOOR_ID = 'upper'
const GROUND_FLOOR_ID = 'ground'
const OVERHANG_MM = 400
const MAIN_WIDTH_MM = 9000
const MAIN_DEPTH_MM = 7000
const MAIN_PLATE_MM = 2700
const MAIN_DECK_TOP_MM = 5100
const WING_PLATE_MM = 2700
const WING_TOP_MM = 4800
const WING_RIDGE_X_MM = 4500
const WING_FRONT_Y_MM = -4000
const WING_GABLE_CORNER_TOPS_MM = [2700, 4200, 4800, 4200, 2700]
const LOWER_PLANE_COUNT = 4
const WING_PLANE_COUNT = 4
const POSITION_TOLERANCE_MM = 1

const scene = (HARNESS_FIXTURES as Record<string, SceneGraph | undefined>)[SCENE_KEY]

function theScene(): SceneGraph {
  expect(scene, `the ${SCENE_KEY} scene of HARNESS_FIXTURES`).toBeDefined()
  return scene as SceneGraph
}

function roofNode(roofId: string): RoofSceneNode {
  const node = nodesOf(theScene(), roofKind).find((candidate) => candidate.roofId === roofId)
  expect(node, roofId).toBeDefined()
  return node as RoofSceneNode
}

function lineCount(node: RoofSceneNode, kind: RoofLineKind): number {
  return node.lines.filter((line) => line.kind === kind).length
}

function extent(values: readonly number[]): { min: number; max: number } {
  return { min: Math.min(...values), max: Math.max(...values) }
}

describe('the house with a mansard main block and a gambrel wing of the scene harness', () => {
  it('is a scene of the harness', () => {
    expect(scene).toBeDefined()
  })

  it('holds a roof node for the main mansard and one for the wing gambrel, and no other', () => {
    expect(
      nodesOf(theScene(), roofKind)
        .map((node) => node.roofId)
        .sort(),
    ).toEqual([MAIN_ROOF_ID, WING_ROOF_ID])
  })

  it('puts the mansard on the upper floor and the wing roof on the ground floor', () => {
    expect(roofNode(MAIN_ROOF_ID).floorId).toBe(UPPER_FLOOR_ID)
    expect(roofNode(WING_ROOF_ID).floorId).toBe(GROUND_FLOOR_ID)
  })

  it('gives the mansard four lower planes and one deck, with a break line along each side of the deck', () => {
    const main = roofNode(MAIN_ROOF_ID)

    expect(
      main.planes.filter((plane) => plane.deck !== true && plane.tier === undefined),
    ).toHaveLength(LOWER_PLANE_COUNT)
    expect(main.planes.filter((plane) => plane.deck === true)).toHaveLength(1)
    expect(main.planes.some((plane) => plane.tier !== undefined)).toBe(false)
    expect(lineCount(main, 'break')).toBe(LOWER_PLANE_COUNT)
  })

  it('lays the deck level at the break height above the plate of the mansard', () => {
    const main = roofNode(MAIN_ROOF_ID)
    const deck = main.planes.find((plane) => plane.deck === true)

    expect(main.plateHeight).toBe(MAIN_PLATE_MM)
    expect(deck?.pieces.flat().length).toBeGreaterThan(0)
    for (const corner of deck?.pieces.flat() ?? []) {
      expect(corner.height).toBeCloseTo(MAIN_DECK_TOP_MM, 0)
    }
    expect(main.top).toBeCloseTo(MAIN_DECK_TOP_MM, 0)
  })

  it('spans the 9000 by 7000 mm main block and its overhang', () => {
    const { footprint } = roofNode(MAIN_ROOF_ID)

    const xs = extent(footprint.map((corner) => corner.x))
    const ys = extent(footprint.map((corner) => corner.y))
    expect(xs.max - xs.min).toBeCloseTo(MAIN_WIDTH_MM + 2 * OVERHANG_MM, 0)
    expect(ys.max - ys.min).toBeCloseTo(MAIN_DEPTH_MM + 2 * OVERHANG_MM, 0)
  })

  it('gives the wing a lower and an upper plane on each long side and no deck', () => {
    const wing = roofNode(WING_ROOF_ID)

    expect(wing.planes).toHaveLength(WING_PLANE_COUNT)
    expect(wing.planes.filter((plane) => plane.tier === 1)).toHaveLength(WING_PLANE_COUNT / 2)
    expect(wing.planes.filter((plane) => plane.tier === undefined)).toHaveLength(
      WING_PLANE_COUNT / 2,
    )
    expect(wing.planes.some((plane) => plane.deck === true)).toBe(false)
  })

  it('runs the wing ridge north along the middle of the wing, 4800 mm above the ground floor', () => {
    const wing = roofNode(WING_ROOF_ID)
    const ridges = wing.lines.filter((line) => line.kind === 'ridge')

    expect(ridges).toHaveLength(1)
    for (const end of [ridges[0]!.from, ridges[0]!.to]) {
      expect(end.x).toBeCloseTo(WING_RIDGE_X_MM, 0)
      expect(end.height).toBeCloseTo(WING_TOP_MM, 0)
    }
    expect(wing.plateHeight).toBe(WING_PLATE_MM)
    expect(wing.top).toBeCloseTo(WING_TOP_MM, 0)
  })

  it('puts a break line on each long side of the wing and two valleys where the wing meets the mansard', () => {
    const wing = roofNode(WING_ROOF_ID)

    expect(lineCount(wing, 'break')).toBe(2)
    expect(lineCount(wing, 'valley')).toBe(2)
  })

  it('stands the wing on the south side of the main block, inside its width, and ends it at the main wall', () => {
    const corners = roofNode(WING_ROOF_ID).planes.flatMap((plane) => plane.pieces.flat())
    const main = extent(roofNode(MAIN_ROOF_ID).footprint.map((corner) => corner.x))

    const ys = extent(corners.map((corner) => corner.y))
    const xs = extent(corners.map((corner) => corner.x))
    expect(ys.max).toBeLessThanOrEqual(POSITION_TOLERANCE_MM)
    expect(ys.min).toBeLessThan(WING_FRONT_Y_MM)
    expect(xs.min).toBeGreaterThan(main.min)
    expect(xs.max).toBeLessThan(main.max)
  })

  it('closes the south end of the wing with a gable-end wall that follows the two slopes in five corners', () => {
    const [gable, ...others] = roofNode(WING_ROOF_ID).gableWalls

    expect(others).toEqual([])
    const corners = gable?.parts.flatMap((part) => [...part.corners]) ?? []
    const topsByX = new Map(corners.map(({ point, top }) => [Math.round(point.x), top]))
    const tops = [...topsByX].sort(([a], [b]) => a - b).map(([, top]) => top)
    expect(tops).toEqual(WING_GABLE_CORNER_TOPS_MM)
  })
})
