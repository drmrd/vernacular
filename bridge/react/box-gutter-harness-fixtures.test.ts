import { describe, expect, it } from 'vitest'
import {
  nodesOf,
  roofKind,
  type Point,
  type RoofGutterEnd,
  type RoofSceneNode,
  type SceneGraph,
} from '../../core'
import { HARNESS_FIXTURES } from './harness-fixtures'

// The invented house of the scene `box-gutter-house`: a two-story main block, 10000 by 8000 mm,
// whose hip roof on the upper floor (plate 2700 mm, pitch 0.5, overhang 500 mm) has a 200 by
// 125 mm copper gutter on its south and east eaves, and a one-story wing, 4000 mm wide and
// 3500 mm deep, on the south side (low y), centered, whose roof (pitch 0.5, overhang 300 mm,
// rake overhang 200 mm) has a south gable, abuts the main block to the north, and has a 150 by
// 100 mm EPDM gutter on both eaves.
const SCENE_KEY = 'box-gutter-house'
const UPPER_FLOOR_ID = 'upper'
const GROUND_FLOOR_ID = 'ground'
const MAIN_BOUNDS = { west: -500, east: 10_500, south: -500, north: 8500 }
const WING_BOUNDS = { west: 2700, east: 7300, south: -3700, north: 0 }
/** The eave line lies the pitch times the overhang below the plate; the floor lies lower still. */
const MAIN_TROUGH_FLOOR_MM = 2700 - 250 - 125
const WING_TROUGH_FLOOR_MM = 2700 - 150 - 100
const MAIN_GUTTER_WIDTH_MM = 200
const WING_GUTTER_WIDTH_MM = 150
/** A trough end at a corner of the roof reaches no further in than this. */
const AT_CORNER_MM = 300
const TOLERANCE_DIGITS = 0

const scene = (HARNESS_FIXTURES as Record<string, SceneGraph | undefined>)[SCENE_KEY]

function roofOn(floorId: string): RoofSceneNode {
  expect(scene, `the ${SCENE_KEY} scene of HARNESS_FIXTURES`).toBeDefined()
  const nodes = nodesOf(scene as SceneGraph, roofKind).filter((node) => node.floorId === floorId)
  expect(nodes, `the roofs on the ${floorId} floor`).toHaveLength(1)
  return nodes[0]!
}

function boundsOf(points: readonly Point[]) {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  return {
    west: Math.min(...xs),
    east: Math.max(...xs),
    south: Math.min(...ys),
    north: Math.max(...ys),
  }
}

const narrowestExtent = (points: readonly Point[]): number => {
  const { west, east, south, north } = boundsOf(points)
  return Math.min(east - west, north - south)
}

const isAt = (end: RoofGutterEnd, corner: Point): boolean =>
  end.corners.every(
    (point) =>
      Math.abs(point.x - corner.x) <= AT_CORNER_MM && Math.abs(point.y - corner.y) <= AT_CORNER_MM,
  )

const endsAtY = (node: RoofSceneNode, y: number): RoofGutterEnd[] =>
  node.gutters.ends.filter((end) => end.corners.every((point) => Math.abs(point.y - y) < 1))

function expectTroughFloors(node: RoofSceneNode, height: number, width: number): void {
  expect(node.gutters.floors).toHaveLength(2)
  for (const floor of node.gutters.floors) {
    expect(floor.height).toBeCloseTo(height, TOLERANCE_DIGITS)
    expect(narrowestExtent(floor.corners)).toBeCloseTo(width, TOLERANCE_DIGITS)
  }
}

describe('the house with box gutters of the scene harness', () => {
  it('has one roof on each floor, and no other', () => {
    expect(roofOn(UPPER_FLOOR_ID).roofId).not.toBe(roofOn(GROUND_FLOOR_ID).roofId)
    expect(nodesOf(scene as SceneGraph, roofKind)).toHaveLength(2)
  })

  it('has a main roof and a wing roof of the stated outlines', () => {
    expect(boundsOf(roofOn(UPPER_FLOOR_ID).footprint)).toEqual(MAIN_BOUNDS)
    expect(boundsOf(roofOn(GROUND_FLOOR_ID).footprint)).toEqual(WING_BOUNDS)
  })

  it('has two copper troughs on the main roof', () => {
    const main = roofOn(UPPER_FLOOR_ID)

    expectTroughFloors(main, MAIN_TROUGH_FLOOR_MM, MAIN_GUTTER_WIDTH_MM)
    expect(Object.values(main.gutterLiners)).toEqual(['copper', 'copper'])
  })

  it('has two EPDM troughs on the wing roof', () => {
    const wing = roofOn(GROUND_FLOOR_ID)

    expectTroughFloors(wing, WING_TROUGH_FLOOR_MM, WING_GUTTER_WIDTH_MM)
    expect(Object.values(wing.gutterLiners)).toEqual(['epdm', 'epdm'])
  })

  it('leaves the south-east miter of the main roof open and stops its troughs on two hips', () => {
    const { ends } = roofOn(UPPER_FLOOR_ID).gutters
    const { west, east, south, north } = MAIN_BOUNDS
    const endsAt = (corner: Point) => ends.filter((end) => isAt(end, corner))

    expect(ends).toHaveLength(2)
    expect(endsAt({ x: west, y: south })).toHaveLength(1)
    expect(endsAt({ x: east, y: north })).toHaveLength(1)
    expect(endsAt({ x: east, y: south })).toHaveLength(0)
  })

  it('closes each trough of the wing at its rake and at the main wall', () => {
    const wing = roofOn(GROUND_FLOOR_ID)

    expect(wing.gutters.ends).toHaveLength(4)
    expect(endsAtY(wing, WING_BOUNDS.south)).toHaveLength(2)
    expect(endsAtY(wing, WING_BOUNDS.north)).toHaveLength(2)
  })
})
