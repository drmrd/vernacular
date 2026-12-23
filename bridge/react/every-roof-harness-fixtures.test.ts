import { describe, expect, it } from 'vitest'
import {
  bayKind,
  chimneyKind,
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
const MAIN_EAVE_COUNT = 2
const BAY_COUNT = 3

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

function valleyCount(node: Pick<RoofSceneNode, 'lines'>): number {
  return node.lines.filter((line) => line.kind === 'valley').length
}

describe('the building with every roof shape of the scene harness', () => {
  it('holds a roof node for every roof and a roofed porch node for every porch', () => {
    expect(
      nodesOf(SCENE, roofKind)
        .map((node) => node.roofId)
        .sort(),
    ).toEqual([
      'bay-roof',
      'bow-roof',
      'covered-roof',
      'cross-gable',
      'main-gambrel',
      'oriel-roof',
      'wing-roof',
    ])
    const roofedPorches = nodesOf(SCENE, porchKind).filter(({ roof }) => roof !== undefined)
    expect(roofedPorches.map(({ porchId }) => porchId).sort()).toEqual([
      'mansard-porch',
      'wing-porch',
      'wrap-around-porch',
    ])
  })

  it('puts two valleys on the main gambrel where the cross gable meets its front', () => {
    const valleys = valleyCount(roofNode('main-gambrel')) + valleyCount(roofNode('cross-gable'))
    expect(valleys).toBe(CROSS_GABLE_VALLEY_COUNT)
  })

  it('breaks the slope of the main roof and lays a box gutter on both of its eaves', () => {
    const main = roofNode('main-gambrel')
    expect(main.lines.some(({ kind }) => kind === 'break')).toBe(true)
    expect(Object.keys(main.gutterLiners)).toHaveLength(MAIN_EAVE_COUNT)
  })

  it('turns the wrap-around porch roof round the corner of the house and joins its arm along two valleys', () => {
    const porch = nodesOf(SCENE, porchKind).find(({ porchId }) => porchId === 'wrap-around-porch')
    expect(porch?.roof && valleyCount(porch.roof)).toBe(PORCH_VALLEY_COUNT)
  })

  it('fits every bay window on its wall', () => {
    const bays = nodesOf(SCENE, bayKind)
    expect(bays).toHaveLength(BAY_COUNT)
    expect(bays.every(({ fits }) => fits)).toBe(true)
  })

  it('takes both chimney stacks up through a roof to a cap', () => {
    const capped = nodesOf(SCENE, chimneyKind).filter(({ cap }) => cap !== undefined)
    expect(capped.map(({ chimneyId }) => chimneyId).sort()).toEqual(['main-stack', 'wing-stack'])
    expect(capped.every(({ roofOver }) => roofOver)).toBe(true)
  })

  it('cuts a chimney breast from the main rooms of both stories and from the wing room, not from the court', () => {
    const rooms = nodesOf(SCENE, roomKind)
    const withABreast = rooms.filter(({ cut }) => cut !== undefined)

    expect(withABreast.map(({ floorId }) => floorId).sort()).toEqual(['ground', 'ground', 'upper'])
    expect(
      rooms.filter((room) => !withABreast.includes(room)).map(({ recordId }) => recordId),
    ).toEqual(['court'])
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

  it('holds a small roof on the upper floor that the main roof covers entirely, with no lines and its footprint as its hit bounds', () => {
    const upper = everyRoofProject().floors.find((floor) => floor.id === 'upper')
    const covered = upper?.roofs?.find((roof) => roof.id === 'covered-roof')
    expect(covered).toBeDefined()
    const node = roofNode('covered-roof')

    expect(node.lines).toEqual([])
    expect(roofHit.bounds(node)).toEqual(planBoundsOf(roofFootprint(covered!)))
  })
})
