import { describe, expect, it } from 'vitest'

import { type OpeningGround, openingGroundAt, type WallCutInput } from './junction-openings'
import { armWalls } from './mixed-junction-test-support'
import { cutInputOf } from './wall-cut-test-support'
import { wallJunctions } from './wall-junctions'

const THICK = 450

/** The ground of the openings beside every fill of the walls. */
function groundsOf(input: WallCutInput): OpeningGround[] {
  const junctions = wallJunctions(input.graph, input.thicknessByEdge)
  return junctions.fills.flatMap((fill) => openingGroundAt({ ...input, ...junctions, fill }))
}

const numbersOf = (grounds: readonly OpeningGround[]) =>
  grounds.map(({ edgeIndex, gapIndex }) => ({ edgeIndex, gapIndex }))

describe('the ground of the openings beside a junction', () => {
  it('names the edge and the gap of the one opening that comes near', () => {
    const walls = armWalls([
      [THICK, 0],
      [THICK, 90],
      [THICK, 45],
    ])
    const middle = walls[2]!
    const input = cutInputOf(walls, [
      { wall: middle, from: 2000, to: 2500 },
      { wall: middle, from: 160, to: 973 },
    ])
    const edgeIndex = input.graph.edges.findIndex((edge) => edge.wallId === middle.id)

    const grounds = groundsOf(input)

    expect(numbersOf(grounds)).toEqual([{ edgeIndex, gapIndex: 1 }])
  })
})
