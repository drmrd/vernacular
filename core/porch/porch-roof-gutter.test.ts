import { describe, expect, it } from 'vitest'
import { rejectionOf } from '../commands/rejection-of'
import type { Porch, PorchEdge } from '../model/porch'
import type { Roof, RoofGutter } from '../model/roof'
import {
  PORCH_GUTTER,
  withPorchGutters,
  withStoredValues,
} from './porch-gutter-samples-test-support'
import { entryBayPorch } from './porch-inside-corner-samples-test-support'
import { isOpenEave, porchRoofEdge } from './porch-roof'
import { porchRoofBodies } from './porch-roof-bodies'
import { checkedPorch } from './porch-rules'
import { samplePorch } from './porch-samples-test-support'

/** One millimeter over the widest gutter of a house roof. */
const TOO_WIDE_MM = 601
/** As deep as the eave of the sample porch, which a gutter has to stay above. */
const TOO_DEEP_MM = 200

const START = { x: 0, y: 0 }
/** The two edges of the entry-bay porch that make one roof side, on either side of the bay. */
const FIRST_EDGE_OF_FRONT = 'front-west'
const LATER_EDGE_OF_FRONT = 'front-east'

function southEdge(values: Partial<PorchEdge>): PorchEdge {
  return { id: 'south', start: START, kind: 'open', ...values }
}

function gutteredEdgesOf(bodies: readonly Roof[]) {
  return bodies.flatMap((body) => body.outline.filter((edge) => edge.gutter !== undefined))
}

function ruleRefusing(porch: Porch): string | undefined {
  try {
    checkedPorch(porch)
  } catch (error) {
    return rejectionOf(error)?.rule
  }
  return undefined
}

describe('porchRoofEdge of a porch edge with a box gutter', () => {
  it.each([
    ['stores no roof edge kind', {}],
    ['stores the kind eave', { roofEdge: 'eave' as const }],
  ])('carries the gutter of an open edge that %s onto its eave', (_label, stored) => {
    const edge = southEdge({ ...stored, gutter: PORCH_GUTTER })

    expect(porchRoofEdge(edge)).toStrictEqual({
      id: 'south',
      start: START,
      kind: 'eave',
      gutter: PORCH_GUTTER,
    })
  })

  it.each([
    ['an open edge under a gable', { roofEdge: 'gable' as const }, 'gable'],
    ['an attached edge', { kind: 'attached' as const }, 'abutting'],
    [
      'an attached edge that stores the kind eave',
      { kind: 'attached' as const, roofEdge: 'eave' as const },
      'eave',
    ],
  ])('gives no gutter for %s', (_label, stored, kind) => {
    const edge = southEdge({ ...stored, gutter: PORCH_GUTTER })

    expect(porchRoofEdge(edge)).toStrictEqual({ id: 'south', start: START, kind })
  })
})

describe('isOpenEave', () => {
  it.each<[string, Partial<PorchEdge>, boolean]>([
    ['an open edge with no stored kind', {}, true],
    ['an open edge stored as an eave', { roofEdge: 'eave' }, true],
    ['an open edge stored as a gable', { roofEdge: 'gable' }, false],
    ['an attached edge', { kind: 'attached' }, false],
    ['an attached edge stored as an eave', { kind: 'attached', roofEdge: 'eave' }, false],
  ])('answers for %s', (_label, values, expected) => {
    expect(isOpenEave(southEdge(values))).toBe(expected)
  })
})

describe('porchRoofBodies of a porch with box gutters', () => {
  it('gives the one body of a convex porch the gutter on each of its guttered eaves', () => {
    const porch = withPorchGutters(samplePorch(), {
      south: PORCH_GUTTER,
      east: PORCH_GUTTER,
      west: PORCH_GUTTER,
    })

    const bodies = porchRoofBodies(porch)

    expect(bodies).toHaveLength(1)
    expect(bodies[0]?.outline.map(({ id, gutter }) => [id, gutter])).toStrictEqual([
      ['south', PORCH_GUTTER],
      ['east', PORCH_GUTTER],
      ['north', undefined],
      ['west', PORCH_GUTTER],
    ])
  })

  it('gives a roof side of two edges the gutter of its first edge', () => {
    const porch = withPorchGutters(entryBayPorch(), { [FIRST_EDGE_OF_FRONT]: PORCH_GUTTER })

    const guttered = gutteredEdgesOf(porchRoofBodies(porch))

    expect([...new Set(guttered.map((edge) => edge.id))]).toStrictEqual([FIRST_EDGE_OF_FRONT])
    for (const edge of guttered) expect(edge.gutter).toStrictEqual(PORCH_GUTTER)
  })

  it('reads no gutter from a later edge of a roof side', () => {
    const porch = withPorchGutters(entryBayPorch(), { [LATER_EDGE_OF_FRONT]: PORCH_GUTTER })

    const bodies = porchRoofBodies(porch)

    expect(bodies.length).toBeGreaterThan(1)
    expect(gutteredEdgesOf(bodies)).toStrictEqual([])
  })

  it('accepts a roof side whose two edges hold different gutters, and the first edge wins', () => {
    const porch = withPorchGutters(entryBayPorch(), {
      [FIRST_EDGE_OF_FRONT]: PORCH_GUTTER,
      [LATER_EDGE_OF_FRONT]: { ...PORCH_GUTTER, width: TOO_WIDE_MM },
    })

    expect(checkedPorch(porch)).toEqual(porch)
    const guttered = gutteredEdgesOf(porchRoofBodies(porch))
    expect(guttered.length).toBeGreaterThan(0)
    for (const edge of guttered) {
      expect([edge.id, edge.gutter]).toStrictEqual([FIRST_EDGE_OF_FRONT, PORCH_GUTTER])
    }
  })

  it('has no body for a porch with gutters on its edges and no roof', () => {
    const porch = withPorchGutters(samplePorch(), { south: PORCH_GUTTER })
    delete porch.roof

    expect(porchRoofBodies(porch)).toStrictEqual([])
  })
})

describe('checkedPorch of a porch with a box gutter', () => {
  const tooWide: RoofGutter = { ...PORCH_GUTTER, width: TOO_WIDE_MM }
  const tooDeep: RoofGutter = { ...PORCH_GUTTER, depth: TOO_DEEP_MM }

  it.each([
    ['601 mm wide', tooWide, 'roof/gutter-width'],
    ['200 mm deep', tooDeep, 'roof/gutter-depth'],
  ])('refuses a gutter %s on an eave, as on a house roof', (_label, gutter, rule) => {
    const porch = withPorchGutters(samplePorch(), { south: gutter })

    expect(ruleRefusing(porch)).toBe(rule)
  })

  it.each<[string, string, Partial<PorchEdge>]>([
    ['a gable side', 'east', { roofEdge: 'gable' }],
    ['an attached edge', 'north', {}],
    ['an attached edge stored as an eave', 'north', { roofEdge: 'eave' }],
  ])('accepts a gutter too wide on %s, because it is not read', (_label, edgeId, stored) => {
    const porch = withStoredValues(samplePorch(), [edgeId], { ...stored, gutter: tooWide })

    expect(checkedPorch(porch)).toEqual(porch)
  })
})
