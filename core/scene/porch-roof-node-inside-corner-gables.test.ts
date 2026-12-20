import { beforeEach, describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import { entryBayPorch, wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { between, hasLine, ofKind } from '../roof/joined-roof-lines-test-support'
import { expectAreaOf, planeAreaOf, roofOfAlonePorch } from './porch-roof-node-test-support'
import type { RoofSceneNode } from './roof-scene-node'

function gabledAt(porch: Porch, edgeIds: readonly string[]): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edgeIds.includes(edge.id) ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

/**
 * The wrap-around porch with gables on the ends of both arms. Its eaves stand at 2325, and the hip
 * of the inside corner stays where it was: from (-2300, -2300, 2325) to (0, 0, 2900).
 */
describe('the roof node of a wrap-around porch with a gable on the end of each arm', () => {
  let roof: RoofSceneNode
  beforeEach(() => {
    roof = roofOfAlonePorch(gabledAt(wrapAroundPorch(), ['east-end', 'north-end']))
  })

  it('stands a gable wall on each arm end and on no other edge', () => {
    expect(roof.gableWalls.map((wall) => wall.edgeId).sort()).toStrictEqual([
      'east-end',
      'north-end',
    ])
  })

  it('keeps the hip of the inside corner', () => {
    expect(hasLine(ofKind(roof.lines, 'hip'), between([-2300, -2300, 2325], [0, 0, 2900]))).toBe(
      true,
    )
  })

  it('has no plane on a gable edge', () => {
    expect(roof.planes.map((plane) => plane.edgeId).sort()).toStrictEqual(['south', 'west'])
  })
})

/**
 * The entry bay porch has a strip 8000 by 2000 along the wall and a bay 2000 wide that projects
 * 1500 past the strip, from x = 3000 to x = 5000. With a gable on the bay front, the ridge of the
 * bay runs on x = 4000, 1300 in from each bay eave at x = 2700 and x = 5300, at a height of
 * 2325 + 1300 * 0.25 = 2650. A valley runs at 45 degrees from each inside corner of the eaves,
 * (2700, -2300) and (5300, -2300), to the ridge at (4000, -1000).
 */
describe('the roof node of a porch with a gabled entry bay', () => {
  let roof: RoofSceneNode
  beforeEach(() => {
    roof = roofOfAlonePorch(gabledAt(entryBayPorch(), ['bay-front']))
  })

  it('runs a valley from each inside corner of the eaves to the foot of the ridge', () => {
    const valleys = ofKind(roof.lines, 'valley')

    expect(hasLine(valleys, between([2700, -2300, 2325], [4000, -1000, 2650]))).toBe(true)
    expect(hasLine(valleys, between([5300, -2300, 2325], [4000, -1000, 2650]))).toBe(true)
  })

  it('runs the ridge of the bay from the gable, 300 past the front of the bay, to the valleys', () => {
    expect(
      hasLine(ofKind(roof.lines, 'ridge'), between([4000, -3800, 2650], [4000, -1000, 2650])),
    ).toBe(true)
  })

  it('stands one gable wall, on the front of the bay', () => {
    expect(roof.gableWalls.map((wall) => wall.edgeId)).toStrictEqual(['bay-front'])
  })

  it('has one plane for the slope along the front, with the id of its first edge, and the bay cut out of it', () => {
    expect(roof.planes.filter((plane) => plane.edgeId === 'front-east')).toHaveLength(0)
    expect(roof.planes.filter((plane) => plane.edgeId === 'front-west')).toHaveLength(1)
    expectAreaOf(planeAreaOf(roof, ['front-west']), 12_800_000)
  })
})
