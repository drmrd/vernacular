import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  edgeKindsForForm,
  edgeKindsWithRidgeTurned,
  gableEndWalls,
  roofBody,
  roofFormOf,
  roofFormsFor,
  setRoofEdgeKinds,
  type RoofEdge,
  type RoofForm,
} from '../index'
import {
  GROUND_FLOOR_ID,
  projectWithRoofs,
  roofDispatcher,
} from '../commands/handlers/roof-commands-test-support'
import { kindsRecord, pentagon, triangle } from './roof-form-test-support'
import { roofArbitrary } from './roof-arbitraries-test-support'
import { GABLE_KINDS, HIP_KINDS, SHED_KINDS, sampleRoof } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const SQUARE_MM = 8000
const NARROW_WIDTH_MM = 6000
const TALL_DEPTH_MM = 10_000
const PROPERTY_RUNS = 200
const PROPERTY_SEED = 20261210

function rectangle(width: number, depth: number): RoofEdge[] {
  return sampleRoof(
    {},
    {
      outline: [
        { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
        { id: 'east', start: { x: width, y: 0 }, kind: 'eave' },
        { id: 'north', start: { x: width, y: depth }, kind: 'eave' },
        { id: 'west', start: { x: 0, y: depth }, kind: 'eave' },
      ],
    },
  ).outline
}

const roofWithEnds = roofArbitrary.chain(({ outline }) =>
  fc.subarray(outline.map(({ id }) => id)).chain((runningIn) =>
    fc.subarray(runningIn).map((joined) => ({
      outline,
      ends: { runningIn: new Set(runningIn), joined: new Set(joined) },
    })),
  ),
)

describe('roofFormsFor', () => {
  it('offers the hip, gable, and shed forms to a four-edge outline', () => {
    const forms: RoofForm[] = roofFormsFor(sampleRoof().outline)

    expect(forms).toEqual(['hip', 'gable', 'shed'])
  })

  it('offers only the hip and shed forms to a triangle', () => {
    expect(roofFormsFor(triangle())).toEqual(['hip', 'shed'])
  })

  it('offers only the hip and shed forms to a pentagon', () => {
    expect(roofFormsFor(pentagon())).toEqual(['hip', 'shed'])
  })

  it('offers all three forms to a four-edge outline with one abutting edge', () => {
    expect(roofFormsFor(sampleRoof({ north: 'abutting' }).outline)).toEqual([
      'hip',
      'gable',
      'shed',
    ])
  })

  it('offers no gable form when two neighboring edges abut', () => {
    const outline = sampleRoof({ north: 'abutting', west: 'abutting' }).outline

    expect(roofFormsFor(outline)).toEqual(['hip', 'shed'])
  })

  it('offers the gable and shed forms when two opposite edges abut', () => {
    const outline = sampleRoof({ south: 'abutting', north: 'abutting' }).outline

    expect(roofFormsFor(outline)).toEqual(['gable', 'shed'])
  })

  it('offers only the shed form when one edge is free', () => {
    const outline = sampleRoof({
      east: 'abutting',
      north: 'abutting',
      west: 'abutting',
    }).outline

    expect(roofFormsFor(outline)).toEqual(['shed'])
  })

  it('offers only forms that read back as themselves once set', () => {
    fc.assert(
      fc.property(roofWithEnds, ({ outline, ends }) => {
        for (const form of roofFormsFor(outline, ends)) {
          const kinds = edgeKindsForForm(outline, form, ends)
          const set = outline.map((edge) => ({ ...edge, kind: kinds[edge.id] ?? edge.kind }))

          expect(Object.keys(kinds).sort()).toEqual(outline.map(({ id }) => id).sort())
          for (const edge of outline) {
            if (edge.kind === 'abutting') expect(kinds[edge.id]).toBe('abutting')
          }
          expect(roofFormOf(set, ends.joined)).toBe(form)
        }
      }),
      { numRuns: PROPERTY_RUNS, seed: PROPERTY_SEED },
    )
  })
})

describe('edgeKindsForForm', () => {
  it('makes every edge of the sample outline an eave for the hip form', () => {
    expect(edgeKindsForForm(sampleRoof().outline, 'hip')).toEqual(
      kindsRecord('eave', 'eave', 'eave', 'eave'),
    )
  })

  it('puts the eaves on the long sides of the sample outline for the gable form', () => {
    expect(edgeKindsForForm(sampleRoof().outline, 'gable')).toEqual(
      kindsRecord('eave', 'gable', 'eave', 'gable'),
    )
  })

  it('puts the gable eaves on the long pair when the outline is taller than wide', () => {
    expect(edgeKindsForForm(rectangle(NARROW_WIDTH_MM, TALL_DEPTH_MM), 'gable')).toEqual(
      kindsRecord('gable', 'eave', 'gable', 'eave'),
    )
  })

  it('puts the gable eaves on the first and third edges of a square', () => {
    expect(edgeKindsForForm(rectangle(SQUARE_MM, SQUARE_MM), 'gable')).toEqual(
      kindsRecord('eave', 'gable', 'eave', 'gable'),
    )
  })

  it('puts the shed eave on the first of the longest edges of the sample outline', () => {
    expect(edgeKindsForForm(sampleRoof().outline, 'shed')).toEqual(
      kindsRecord('eave', 'gable', 'gable', 'gable'),
    )
  })

  it('puts the shed eave on a long edge when the outline is taller than wide', () => {
    expect(edgeKindsForForm(rectangle(NARROW_WIDTH_MM, TALL_DEPTH_MM), 'shed')).toEqual(
      kindsRecord('gable', 'eave', 'gable', 'gable'),
    )
  })

  it('takes the hip form on a triangle', () => {
    expect(edgeKindsForForm(triangle(), 'hip')).toEqual({
      base: 'eave',
      right: 'eave',
      left: 'eave',
    })
  })

  it('refuses the gable form on a triangle', () => {
    expect(() => edgeKindsForForm(triangle(), 'gable')).toThrow(/needs an outline of four edges/)
  })
})

describe('edgeKindsWithRidgeTurned', () => {
  it('swaps the eaves and the gables of a gable roof, and a second turn restores it', () => {
    const turned = edgeKindsWithRidgeTurned(sampleRoof(GABLE_KINDS).outline)

    expect(turned).toEqual(kindsRecord('gable', 'eave', 'gable', 'eave'))

    const turnedBack = edgeKindsWithRidgeTurned(sampleRoof(turned).outline)

    expect(turnedBack).toEqual(GABLE_KINDS)
  })

  it('moves the eave of a shed roof to the east edge', () => {
    expect(edgeKindsWithRidgeTurned(sampleRoof(SHED_KINDS).outline)).toEqual(
      kindsRecord('gable', 'eave', 'gable', 'gable'),
    )
  })

  it('leaves a hip roof as it is', () => {
    expect(edgeKindsWithRidgeTurned(sampleRoof(HIP_KINDS).outline)).toEqual(HIP_KINDS)
  })

  it('leaves the abutting edge of a porch roof as it is', () => {
    expect(edgeKindsWithRidgeTurned(sampleRoof({ north: 'abutting' }).outline)).toEqual(
      kindsRecord('eave', 'eave', 'abutting', 'eave'),
    )
  })

  it('moves the eave of a lean-to past the abutting edge, and three turns restore it', () => {
    const leanTo = kindsRecord('eave', 'gable', 'abutting', 'gable')
    const once = edgeKindsWithRidgeTurned(sampleRoof(leanTo).outline)
    const twice = edgeKindsWithRidgeTurned(sampleRoof(once).outline)
    const thrice = edgeKindsWithRidgeTurned(sampleRoof(twice).outline)

    expect(once).toEqual(kindsRecord('gable', 'eave', 'abutting', 'gable'))
    expect(twice).toEqual(kindsRecord('gable', 'gable', 'abutting', 'eave'))
    expect(thrice).toEqual(leanTo)
  })

  it('leaves a gable roof with an abutting edge as it is', () => {
    const kinds = kindsRecord('gable', 'eave', 'abutting', 'eave')

    expect(edgeKindsWithRidgeTurned(sampleRoof(kinds).outline)).toEqual(kinds)
  })
})

describe('setting the form of a roof through its edge kinds', () => {
  it('turns a hip roof into a gable roof with two gable-end walls', () => {
    const hip = sampleRoof()
    const project = projectWithRoofs([hip])
    const kinds = edgeKindsForForm(hip.outline, 'gable')

    roofDispatcher(project).dispatch(setRoofEdgeKinds(GROUND_FLOOR_ID, hip.id, kinds))

    const roof = project.floors[0]?.roofs?.find((candidate) => candidate.id === hip.id)
    expect(roof).toBeDefined()
    expect(roofFormOf(roof?.outline ?? [])).toBe('gable')
    expect(roof && gableEndWalls(roofBody(roof, FLOOR))).toHaveLength(2)
  })
})
