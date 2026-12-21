import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Roof, RoofEdgeKind } from '../model/roof'
import { entryBayPorch, wrapAroundPorch } from './porch-inside-corner-samples-test-support'
import { porchRoofBodies, porchRoofSides } from './porch-roof-bodies'
import { checkedPorch } from './porch-rules'
import { samplePorch } from './porch-samples-test-support'

const MIXED_KINDS = 'Porch edges under one roof slope must have the same roof edge kind'
const NO_EAVE = 'A roof needs at least one eave edge'

function withRoofEdges(porch: Porch, ...kinds: [edgeId: string, kind: RoofEdgeKind][]): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) => {
      const kind = kinds.find(([edgeId]) => edgeId === edge.id)?.[1]
      return kind === undefined ? edge : { ...edge, roofEdge: kind }
    }),
  }
}

function side(kind: RoofEdgeKind, ...edgeIds: string[]): { edgeIds: string[]; kind: RoofEdgeKind } {
  return { edgeIds, kind }
}

describe('porchRoofSides', () => {
  it('lists one side for each open edge of a rectangle porch, with the kind the edge resolves to', () => {
    const porch = withRoofEdges(samplePorch(), ['east', 'gable'])

    expect(porchRoofSides(porch)).toEqual([
      side('eave', 'south'),
      side('gable', 'east'),
      side('eave', 'west'),
    ])
  })

  it('lists four sides for a wrap-around porch', () => {
    expect(porchRoofSides(wrapAroundPorch())).toEqual([
      side('eave', 'south'),
      side('eave', 'east-end'),
      side('eave', 'north-end'),
      side('eave', 'west'),
    ])
  })

  it('lists six sides for a porch with an entry bay, the two front edges forming one', () => {
    const sides = porchRoofSides(entryBayPorch())

    expect(sides).toHaveLength(6)
    expect(sides).toEqual(
      expect.arrayContaining([
        side('eave', 'front-west', 'front-east'),
        side('eave', 'bay-west'),
        side('eave', 'bay-front'),
        side('eave', 'bay-east'),
        side('eave', 'east-end'),
        side('eave', 'west-end'),
      ]),
    )
  })
})

describe('checkedPorch roof side rule', () => {
  it('refuses a porch whose two front edges under one slope have different roof edge kinds', () => {
    const porch = withRoofEdges(entryBayPorch(), ['front-east', 'gable'])

    expect(() => checkedPorch(porch)).toThrow(MIXED_KINDS)
  })

  it('applies the roof rules to a porch whose two front edges are both gables', () => {
    const porch = withRoofEdges(entryBayPorch(), ['front-west', 'gable'], ['front-east', 'gable'])

    expect(checkedPorch(porch)).toEqual(porch)
  })

  it('refuses a wrap-around porch with gables on its south, west, and east-end sides, which leaves a body with no eave', () => {
    const porch = withRoofEdges(
      wrapAroundPorch(),
      ['south', 'gable'],
      ['west', 'gable'],
      ['east-end', 'gable'],
    )

    expect(() => checkedPorch(porch)).toThrow(NO_EAVE)
  })

  it('accepts a wrap-around porch with gables on its east-end and north-end sides', () => {
    const porch = withRoofEdges(wrapAroundPorch(), ['east-end', 'gable'], ['north-end', 'gable'])

    expect(checkedPorch(porch)).toEqual(porch)
  })

  it('accepts an entry bay with a gable on its front and roofs the bay with eave, gable, eave, and abutting sides', () => {
    const porch = withRoofEdges(entryBayPorch(), ['bay-front', 'gable'])

    const bay: Roof | undefined = porchRoofBodies(checkedPorch(porch))[1]

    expect(bay?.outline.map((edge) => `${edge.id}:${edge.kind}`).sort()).toEqual([
      'bay-east:eave',
      'bay-front:gable',
      'bay-west:eave',
      'wall:abutting',
    ])
  })
})
