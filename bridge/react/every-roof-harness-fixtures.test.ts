import { describe, expect, it } from 'vitest'
import {
  nodesOf,
  pointInPolygon,
  porchKind,
  roofKind,
  roomKind,
  type Point,
  type RoofSceneNode,
} from '../../core'
import { everyRoofProject } from './every-roof-harness-fixtures'
import { HARNESS_FIXTURES } from './harness-fixtures'

const SCENE = HARNESS_FIXTURES['every-roof-building']
const MAIN_EAST_WALL_FACE_MM = 10_000
const COURT_CENTER: Point = { x: 12_000, y: 7000 }
const POSITION_TOLERANCE_MM = 1
const CROSS_GABLE_VALLEY_COUNT = 2
const PORCH_VALLEY_COUNT = 2

function roofNode(roofId: string): RoofSceneNode {
  const node = nodesOf(SCENE, roofKind).find((candidate) => candidate.roofId === roofId)
  expect(node, roofId).toBeDefined()
  return node as RoofSceneNode
}

function valleyCount(node: RoofSceneNode): number {
  return node.lines.filter((line) => line.kind === 'valley').length
}

describe('the building with every roof shape of the scene harness', () => {
  it('holds a roof node for the main hip, the cross gable, the wing, and the bay, and a porch node with a roof', () => {
    expect(
      nodesOf(SCENE, roofKind)
        .map((node) => node.roofId)
        .sort(),
    ).toEqual(['bay-roof', 'cross-gable', 'main-hip', 'wing-roof'])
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
})
