import { describe, expect, it } from 'vitest'
import {
  nodesOf,
  porchKind,
  roofKind,
  roomKind,
  ruleBreaksOf,
  type RoofSceneNode,
} from '../../core'
import { HARNESS_FIXTURES } from './harness-fixtures'
import { resolveHarnessCameraPose } from './scene-harness-camera-pose'
import { shedRoofPorchProject } from './shed-roof-porch-harness-fixtures'

const SCENE = HARNESS_FIXTURES['shed-roof-upper-porch']
const UPPER_FLOOR_ELEVATION_MM = 3000
const PLATE_MM = 2700
const MAIN_ROOF_RISE_MM = 2000
const GRADE_BELOW_FLOOR_MM = 600
const DECK_DROP_MM = 150
const WALL_THICKNESS_MM = 200
const WING_BACK_EDGE_ID = 'wing-back'

function roofNode(roofId: string): RoofSceneNode {
  const node = nodesOf(SCENE, roofKind).find((candidate) => candidate.roofId === roofId)
  expect(node, roofId).toBeDefined()
  return node as RoofSceneNode
}

function porchNode(porchId: string) {
  const node = nodesOf(SCENE, porchKind).find((candidate) => candidate.porchId === porchId)
  expect(node, porchId).toBeDefined()
  return node!
}

describe('the house of the shed roof and upper porch scene', () => {
  it('stores nothing that breaks a rule', () => {
    expect(ruleBreaksOf(shedRoofPorchProject())).toEqual([])
  })

  it('closes a room in the main block on each story and one in the wing', () => {
    expect(nodesOf(SCENE, roomKind).map(({ floorId }) => floorId)).toEqual([
      'ground',
      'ground',
      'upper',
    ])
  })

  it('looks from below the front of the main roof and from above the roof of the wing', () => {
    const eyeHeight = resolveHarnessCameraPose('shed-roof-upper-porch')!.position.y
    const wingTops = roofNode('wing-roof').gableWalls.flatMap((wall) =>
      wall.parts.flatMap((part) => part.corners.map((corner) => corner.top)),
    )

    expect(eyeHeight).toBeLessThan(UPPER_FLOOR_ELEVATION_MM + PLATE_MM + MAIN_ROOF_RISE_MM)
    expect(eyeHeight).toBeGreaterThan(Math.max(...wingTops))
  })

  it('gives the high gable of the wing a top that slopes along it and across its thickness', () => {
    const wall = roofNode('wing-roof').gableWalls.find(({ edgeId }) => edgeId === WING_BACK_EDGE_ID)
    expect(wall!.thickness).toBe(WALL_THICKNESS_MM)
    const tops = wall!.parts.flatMap((part) => part.corners.map(({ top }) => Math.round(top)))

    expect(new Set(tops).size).toBe(tops.length)
  })

  it('stands the upper porch on the story below, with piers on its deck and no skirt', () => {
    const lower = porchNode('ground-porch')
    const upper = porchNode('upper-porch')

    expect(lower.aprons.length).toBeGreaterThan(0)
    expect(upper.aprons).toEqual([])
    expect(lower.piers.map(({ bottom }) => bottom)).toContain(-GRADE_BELOW_FLOOR_MM)
    expect(new Set(upper.piers.map(({ bottom }) => bottom))).toEqual(new Set([-DECK_DROP_MM]))
  })
})
