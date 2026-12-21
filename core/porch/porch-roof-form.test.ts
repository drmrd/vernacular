import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../model/porch'
import type { RoofEdgeKind } from '../model/roof'
import {
  entryBayPorch,
  insideCornerPorch,
  teePorch,
  threeSidedPorch,
  wrapAroundPorch,
} from './porch-inside-corner-samples-test-support'
import {
  porchOutlineForForm,
  porchOutlineWithSideKind,
  porchRoofFormOf,
  porchRoofForms,
} from './porch-roof-form'
import { porchRoofSides } from './porch-roof-bodies'
import { EVERY_STORED_FORM, porchWithoutRoof, samplePorch } from './porch-samples-test-support'

const TEE_EAST_END_MM = 8000
const FRONT_WEST = 'front-west'
const FRONT_EAST = 'front-east'
const REAR_OPEN = 'rear-open'

/** The porch with the roof edge kinds given by edge id. `undefined` stores no `roofEdge` key. */
function withRoofEdges(porch: Porch, kinds: Record<string, RoofEdgeKind | undefined>): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) => {
      if (!(edge.id in kinds)) return edge
      const changed: PorchEdge = { ...edge }
      delete changed.roofEdge
      const kind = kinds[edge.id]
      if (kind !== undefined) changed.roofEdge = kind
      return changed
    }),
  }
}

function roofEdgesById(outline: readonly PorchEdge[]): Record<string, RoofEdgeKind | undefined> {
  return Object.fromEntries(outline.map((edge) => [edge.id, edge.roofEdge]))
}

const WITH_INSIDE_CORNERS: readonly (readonly [string, Porch, string])[] = [
  ['the wrap-around porch', wrapAroundPorch(), 'east-end'],
  ['the three-sided porch', threeSidedPorch(), 'east-end'],
  ['the porch with an inside corner', insideCornerPorch(), 'bay-south'],
  ['the porch with an entry bay', entryBayPorch(), 'bay-front'],
  ['the T porch', teePorch(TEE_EAST_END_MM), 'rear-open'],
]

describe('porchRoofForms', () => {
  it('offers hip, gable, and shed to a rectangle porch with one wall side', () => {
    expect(porchRoofForms(samplePorch())).toStrictEqual(['hip', 'gable', 'shed'])
  })

  it.each(EVERY_STORED_FORM)(
    'offers the same forms to the rectangle porch stored %s',
    (_stored, stored) => {
      expect(porchRoofForms(stored(samplePorch()))).toStrictEqual(['hip', 'gable', 'shed'])
    },
  )

  it.each(WITH_INSIDE_CORNERS)('offers only hip to %s', (_name, porch) => {
    expect(porchRoofForms(porch)).toStrictEqual(['hip'])
  })

  it('offers no form to a porch with no roof', () => {
    expect(porchRoofForms(porchWithoutRoof())).toStrictEqual([])
  })
})

describe('porchRoofFormOf', () => {
  it.each([
    ['all of its open edges are eaves', {}, 'hip'],
    ['one open edge is an eave', { east: 'gable', west: 'gable' }, 'shed'],
    ['two opposite open edges are eaves', { south: 'gable' }, 'gable'],
    ['two neighboring open edges are eaves', { west: 'gable' }, 'mixed'],
  ] as const)('reads a rectangle porch as %s as its form', (_edges, kinds, form) => {
    expect(porchRoofFormOf(withRoofEdges(samplePorch(), kinds))).toBe(form)
  })

  it.each(WITH_INSIDE_CORNERS)(
    'reads %s as a hip with every open edge an eave, and as mixed after one is a gable',
    (_name, porch, edgeId) => {
      expect(porchRoofFormOf(porch)).toBe('hip')
      expect(porchRoofFormOf(withRoofEdges(porch, { [edgeId]: 'gable' }))).toBe('mixed')
    },
  )
})

describe('porchOutlineForForm', () => {
  it('makes the two edges beside the wall eaves for a gable, the sides having a gable end', () => {
    const outline = porchOutlineForForm(samplePorch(), 'gable')

    expect(outline).toStrictEqual(
      withRoofEdges(samplePorch(), { south: 'gable', east: undefined, west: undefined }).outline,
    )
  })

  it('makes only the edge away from the wall an eave for a shed', () => {
    const outline = porchOutlineForForm(samplePorch(), 'shed')

    expect(outline).toStrictEqual(
      withRoofEdges(samplePorch(), { south: undefined, east: 'gable', west: 'gable' }).outline,
    )
  })

  it('stores no roof edge kind on an open edge that is an eave, the default of an open edge', () => {
    const gabled = withRoofEdges(samplePorch(), { south: 'gable', east: 'gable' })

    const outline = porchOutlineForForm(gabled, 'hip')

    expect(outline).toStrictEqual(samplePorch().outline)
    expect(outline.some((edge) => 'roofEdge' in edge)).toBe(false)
  })

  it.each([
    ['unset', undefined],
    ['set', 'abutting'],
  ] as const)(
    'keeps the roof edge kind of an attached edge as it was when it is %s',
    (_state, kind) => {
      const porch = withRoofEdges(samplePorch(), { north: kind })

      for (const form of ['hip', 'gable', 'shed'] as const) {
        const north = porchOutlineForForm(porch, form).find((edge) => edge.id === 'north')
        expect(north).toStrictEqual(porch.outline.find((edge) => edge.id === 'north'))
      }
    },
  )

  it.each(['gable', 'shed'] as const)(
    'gives a %s the same roof edge kinds for each edge however the outline is stored',
    (form) => {
      const expected = roofEdgesById(porchOutlineForForm(samplePorch(), form))

      for (const [, stored] of EVERY_STORED_FORM) {
        expect(roofEdgesById(porchOutlineForForm(stored(samplePorch()), form))).toStrictEqual(
          expected,
        )
      }
    },
  )

  it.each(WITH_INSIDE_CORNERS)(
    'turns every open edge of %s into an eave for a hip, and leaves its attached edges',
    (_name, porch, edgeId) => {
      const wallId = porch.outline.find((edge) => edge.kind === 'attached')?.id ?? 'no-wall'
      const explicit = withRoofEdges(porch, { [edgeId]: 'gable', [wallId]: 'abutting' })

      const outline = porchOutlineForForm(explicit, 'hip')

      expect(outline).toStrictEqual(
        withRoofEdges(porch, { [edgeId]: undefined, [wallId]: 'abutting' }).outline,
      )
      expect(porchRoofFormOf({ ...explicit, outline })).toBe('hip')
    },
  )
})

describe('porchOutlineForForm for a shed on an outline with inside corners', () => {
  it.each(WITH_INSIDE_CORNERS)(
    'throws an error that names the shed, as there is no shed for %s',
    (_name, porch) => {
      expect(() => porchOutlineForForm(porch, 'shed')).toThrow(/shed/)
    },
  )
})

describe('porchOutlineWithSideKind', () => {
  it('sets the kind on every edge of a side that has two, and on no other edge', () => {
    const porch = entryBayPorch()
    const front = porchRoofSides(porch).find((side) => side.edgeIds[0] === FRONT_WEST)
    if (front === undefined) throw new Error('The entry bay porch has no front side')

    const outline = porchOutlineWithSideKind(porch, front, 'gable')

    expect(outline).toStrictEqual(
      withRoofEdges(porch, { [FRONT_WEST]: 'gable', [FRONT_EAST]: 'gable' }).outline,
    )
  })

  it('sets the kind on the one edge of a side that has one, and on no other edge', () => {
    const porch = teePorch(TEE_EAST_END_MM)
    const rear = porchRoofSides(porch).find((side) => side.edgeIds[0] === REAR_OPEN)
    if (rear === undefined) throw new Error('The T porch has no rear side')

    expect(porchOutlineWithSideKind(porch, rear, 'gable')).toStrictEqual(
      withRoofEdges(porch, { [REAR_OPEN]: 'gable' }).outline,
    )
    expect(porchOutlineWithSideKind(porch, rear, 'abutting')).toStrictEqual(
      withRoofEdges(porch, { [REAR_OPEN]: 'abutting' }).outline,
    )
  })

  it('stores no roof edge kind when the side is set back to an eave', () => {
    const gabled = withRoofEdges(entryBayPorch(), { [FRONT_WEST]: 'gable', [FRONT_EAST]: 'gable' })
    const front = porchRoofSides(gabled).find((side) => side.edgeIds[0] === FRONT_WEST)
    if (front === undefined) throw new Error('The entry bay porch has no front side')

    expect(porchOutlineWithSideKind(gabled, front, 'eave')).toStrictEqual(entryBayPorch().outline)
  })
})
