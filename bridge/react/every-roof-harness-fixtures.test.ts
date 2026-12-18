import { describe, expect, it } from 'vitest'
import {
  nodesOf,
  planBoundsOf,
  pointInPolygon,
  porchKind,
  roofFootprint,
  roofHit,
  roofKind,
  roomKind,
  type Point,
  type RoofSceneNode,
} from '../../core'
import { everyRoofProject } from './every-roof-harness-fixtures'
import { HARNESS_FIXTURES } from './harness-fixtures'

const SCENE = HARNESS_FIXTURES['every-roof-building']
const MAIN_EAST_WALL_FACE_MM = 10_000
const MAIN_EAST_WALL_CENTER_MM = 9900
const WALL_SEARCH_MM = 500
const NEAR_END_MM = 100
const FAR_END_MM = 6900
const COURT_CENTER: Point = { x: 12_000, y: 7000 }
const POSITION_TOLERANCE_MM = 1
const CROSS_GABLE_VALLEY_COUNT = 2
const PORCH_VALLEY_COUNT = 2

function roofNode(roofId: string): RoofSceneNode {
  const node = nodesOf(SCENE, roofKind).find((candidate) => candidate.roofId === roofId)
  expect(node, roofId).toBeDefined()
  return node as RoofSceneNode
}

/** The center line x of the main block's east wall on one floor: the vertical wall that spans the block's depth. */
function mainEastWallCenterXs(floorId: string): number[] {
  const floor = everyRoofProject().floors.find((candidate) => candidate.id === floorId)
  return (floor?.walls ?? [])
    .filter(
      (wall) =>
        wall.start.x === wall.end.x &&
        Math.abs(wall.start.x - MAIN_EAST_WALL_FACE_MM) <= WALL_SEARCH_MM &&
        Math.min(wall.start.y, wall.end.y) <= NEAR_END_MM &&
        Math.max(wall.start.y, wall.end.y) >= FAR_END_MM,
    )
    .map((wall) => wall.start.x)
}

function valleyCount(node: RoofSceneNode): number {
  return node.lines.filter((line) => line.kind === 'valley').length
}

describe('the building with every roof shape of the scene harness', () => {
  it('holds a roof node for the main hip, the cross gable, the covered roof, the wing, and the bay, and a porch node with a roof', () => {
    expect(
      nodesOf(SCENE, roofKind)
        .map((node) => node.roofId)
        .sort(),
    ).toEqual(['bay-roof', 'covered-roof', 'cross-gable', 'main-hip', 'wing-roof'])
    const porches = nodesOf(SCENE, porchKind)
    expect(porches).toHaveLength(1)
    expect(porches[0]?.roof).toBeDefined()
  })

  it('puts two valleys on the main hip where the cross gable meets its front', () => {
    const valleys = valleyCount(roofNode('main-hip')) + valleyCount(roofNode('cross-gable'))
    expect(valleys).toBe(CROSS_GABLE_VALLEY_COUNT)
  })

  it('runs the wing roof under the main eave to the main wall with no face past the wall line', () => {
    const westmost = Math.min(
      ...roofNode('wing-roof').planes.flatMap((plane) =>
        plane.pieces.flat().map((point) => point.x),
      ),
    )
    expect(Math.abs(westmost - MAIN_EAST_WALL_FACE_MM)).toBeLessThanOrEqual(POSITION_TOLERANCE_MM)
  })

  it('stacks the east wall of the main block on both stories with its center line on x = 9900', () => {
    expect(mainEastWallCenterXs('ground')).toEqual([MAIN_EAST_WALL_CENTER_MM])
    expect(mainEastWallCenterXs('upper')).toEqual([MAIN_EAST_WALL_CENTER_MM])
  })

  it('joins the porch roof to the wing roof with valleys on the wing roof', () => {
    expect(valleyCount(roofNode('wing-roof'))).toBe(PORCH_VALLEY_COUNT)
  })

  it('leaves the courtyard open: no roof footprint covers the court and its room purpose is Courtyard', () => {
    const footprints = [
      ...nodesOf(SCENE, roofKind),
      ...nodesOf(SCENE, porchKind).flatMap((porch) =>
        porch.roof === undefined ? [] : [porch.roof],
      ),
    ].map((node) => node.footprint)
    expect(footprints.some((footprint) => pointInPolygon(COURT_CENTER, footprint))).toBe(false)

    const court = nodesOf(SCENE, roomKind).find((room) =>
      pointInPolygon(COURT_CENTER, room.polygon),
    )
    expect(court?.openToSky).toBe(true)
    const record = everyRoofProject().roomRecords?.find(
      (candidate) => candidate.id === court?.recordId,
    )
    expect(record?.purpose).toBe('courtyard')
  })

  it('holds a small roof on the upper floor that the main hip covers entirely, with no lines and its footprint as its hit bounds', () => {
    const upper = everyRoofProject().floors.find((floor) => floor.id === 'upper')
    const covered = upper?.roofs?.find((roof) => roof.id === 'covered-roof')
    expect(covered).toBeDefined()
    const node = roofNode('covered-roof')

    expect(node.lines).toEqual([])
    expect(roofHit.bounds(node)).toEqual(planBoundsOf(roofFootprint(covered!)))
  })
})
