import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { RoofEdgeKind } from '../model/roof'
import { bayAndArmPorch, entryBayPorch, teePorch } from './porch-inside-corner-samples-test-support'
import { bodySidesOf, storedFromEveryCorner } from './porch-roof-body-sides-test-support'
import { porchRoofSides } from './porch-roof-bodies'
import { checkedPorch } from './porch-rules'
import { teeBodies } from './porch-tee-bodies-test-support'

function withRoofEdge(porch: Porch, edgeId: string, roofEdge: RoofEdgeKind): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) => (edge.id === edgeId ? { ...edge, roofEdge } : edge)),
  }
}

describe('porchRoofSides lists the edges of a side in order along the side', () => {
  it.each(storedFromEveryCorner(entryBayPorch()).map((porch, shift) => [shift, porch] as const))(
    'puts front-west before front-east when the porch with an entry bay is stored from corner %i',
    (_shift, porch) => {
      const sides = porchRoofSides(porch)

      expect(sides).toHaveLength(6)
      expect(sides).toContainEqual({ edgeIds: ['front-west', 'front-east'], kind: 'eave' })
    },
  )

  it.each(
    storedFromEveryCorner(bayAndArmPorch(2900)).map((porch, shift) => [shift, porch] as const),
  )(
    'puts front-west before front-east when a porch with a bay and an arm is stored from corner %i',
    (_shift, porch) => {
      expect(porchRoofSides(porch)).toContainEqual({
        edgeIds: ['front-west', 'front-east'],
        kind: 'eave',
      })
    },
  )
})

describe('porchRoofSides of a porch whose front arm runs on past its side arm', () => {
  it('lists each of its six open edges as a side of its own, all eaves', () => {
    const sides = porchRoofSides(teePorch(7000))

    expect(sides.map(({ edgeIds }) => edgeIds.join()).sort()).toEqual(
      ['east-end', 'front', 'rear-open', 'side-end', 'side-open', 'west-end'].sort(),
    )
    expect(sides.every(({ kind }) => kind === 'eave')).toBe(true)
  })

  it.each([7000, 12000])('accepts the porch with its east end at %i', (eastEndX) => {
    const porch = teePorch(eastEndX)

    expect(checkedPorch(porch)).toEqual(porch)
  })

  it('makes the open back a gable side that changes the roof when its roof edge is a gable', () => {
    const porch = withRoofEdge(teePorch(7000), 'rear-open', 'gable')

    expect(checkedPorch(porch)).toEqual(porch)
    expect(bodySidesOf(porch)).toEqual(teeBodies(7000, 'gable'))
    expect(porchRoofSides(porch)).toContainEqual({ edgeIds: ['rear-open'], kind: 'gable' })
  })
})
