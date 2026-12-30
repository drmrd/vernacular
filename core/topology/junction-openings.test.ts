import { describe, expect, it } from 'vitest'

import { polygonArea } from '../geometry/polygon'
import { type OpeningGround, openingGroundAt, type WallCutInput } from './junction-openings'
import { armWalls } from './mixed-junction-test-support'
import { at, wallOf } from './partition-end-test-support'
import { cutInputOf } from './wall-cut-test-support'
import { wallJunctions } from './wall-junctions'

const THICK = 450
const PARTITION = 114
const RUN_MM = 3000
const DOOR_MM = 813

/** The ground of the openings beside every fill of the walls. */
function groundsOf(input: WallCutInput): OpeningGround[] {
  const junctions = wallJunctions(input.graph, input.thicknessByEdge)
  return junctions.fills.flatMap((fill) => openingGroundAt({ ...input, ...junctions, fill }))
}

const numbersOf = (grounds: readonly OpeningGround[]) =>
  grounds.map(({ edgeIndex, gapIndex }) => ({ edgeIndex, gapIndex }))

const clearAreaOf = ({ parts }: OpeningGround): number =>
  parts.reduce((total, part) => total + Math.abs(polygonArea(part)), 0)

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

describe('the ground of a door on the through wall of a T', () => {
  const through = wallOf('through', [at(-RUN_MM, 0), at(RUN_MM, 0)], THICK)
  const walls = [through, wallOf('stem', [at(0, -RUN_MM), at(0, 0)], PARTITION)]
  /** From x = 1500 to 2300, on the piece of the through wall east of the stem. */
  const farEast = { wall: through, from: 4500, to: 5300 }
  /** From x = -973 to -160, on the piece west of the stem. */
  const nearWest = { wall: through, from: 2027, to: 2840 }

  it('is none for a door far from the junction on one side of it', () => {
    const grounds = groundsOf(cutInputOf(walls, [farEast]))

    expect(grounds).toEqual([])
  })

  it('keeps the number of a gap that follows one on the other side of the junction', () => {
    const input = cutInputOf(walls, [farEast, nearWest])
    const { edges, vertices } = input.graph
    const west = edges.findIndex(({ a, b }) => [a, b].some((end) => vertices[end]!.x < 0))

    const grounds = groundsOf(input)

    expect(numbersOf(grounds)).toEqual([{ edgeIndex: west, gapIndex: 1 }])
  })
})

describe('the ground of a door where thinner walls end on the face of its wall', () => {
  it.each([0, 100])('is the whole doorway from %s mm on', (from) => {
    const walls = armWalls([
      [THICK, 0],
      [PARTITION, 40],
      [PARTITION, 60],
    ])

    const grounds = groundsOf(cutInputOf(walls, [{ wall: walls[0]!, from, to: from + DOOR_MM }]))

    expect(grounds.map(clearAreaOf)).toEqual([expect.closeTo(DOOR_MM * THICK, 0)])
  })
})
