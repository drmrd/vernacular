import { beforeEach, describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { hasLineThrough, ofKind } from '../roof/joined-roof-lines-test-support'
import { mainRoof } from '../roof/joined-roof-samples-test-support'
import { sampleRoof } from '../roof/roof-samples-test-support'
import { expectPlaneEdges, roofOfPorchBeside } from './porch-roof-node-test-support'
import type { RoofSceneNode } from './roof-scene-node'

const OPEN_EDGES = ['south', 'east-end', 'north-end', 'west']
const STORY_AND_A_HALF_PLATE_MM = 3300
const HOUSE_WIDTH_MM = 10000
const HOUSE_DEPTH_MM = 6000
const SLACK_MM = 1

function insideTheHouse({ x, y }: Point): boolean {
  return x > SLACK_MM && y > SLACK_MM && x < HOUSE_WIDTH_MM - SLACK_MM && y < HOUSE_DEPTH_MM
}

/**
 * Without a run-on the node has the trim that it has always had: four eave lines, four soffits, and
 * four fascias, all of them on the porch side of the walls of the house.
 */
describe('the roof node of a wrap-around porch beside a house roof that it does not run on over', () => {
  let roof: RoofSceneNode
  beforeEach(() => {
    roof = roofOfPorchBeside([mainRoof()], wrapAroundPorch())
  })

  it('has one plane for each open edge', () => {
    expectPlaneEdges(roof, OPEN_EDGES)
  })

  it('has the soffits, fascias, and eave lines of its four open sides, none of them in the house', () => {
    const eaves = ofKind(roof.lines, 'eave')

    expect([eaves.length, roof.soffits.length, roof.fascias.length]).toStrictEqual([4, 4, 4])
    expect(roof.soffits.flatMap(({ corners }) => corners).filter(insideTheHouse)).toStrictEqual([])
    expect(roof.fascias.flatMap(({ from, to }) => [from, to]).filter(insideTheHouse)).toStrictEqual(
      [],
    )
    expect(eaves.flatMap(({ from, to }) => [from, to]).filter(insideTheHouse)).toStrictEqual([])
  })
})

describe('the roof node of a wrap-around porch under a house roof with a plate at its top', () => {
  it('abuts the house along both walls and has no hip beyond them', () => {
    const house = sampleRoof({}, { plateHeight: STORY_AND_A_HALF_PLATE_MM })

    const roof = roofOfPorchBeside([house], wrapAroundPorch())

    expect(hasLineThrough(roof.lines, 'abutment', { x: 5000, y: 0 })).toBe(true)
    expect(hasLineThrough(roof.lines, 'abutment', { x: 0, y: 2000 })).toBe(true)
    expect(hasLineThrough(roof.lines, 'hip', { x: 400, y: 400 })).toBe(false)
  })
})
