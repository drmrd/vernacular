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
  type RoofEdgeKind,
} from '../index'
import {
  GROUND_FLOOR_ID,
  projectWithRoofs,
  roofDispatcher,
} from '../commands/handlers/roof-commands-test-support'
import { GABLE_KINDS, HIP_KINDS, SHED_KINDS, sampleRoof } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const SQUARE_MM = 8000
const NARROW_WIDTH_MM = 6000
const TALL_DEPTH_MM = 10_000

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

function triangle(): RoofEdge[] {
  return [
    { id: 'base', start: { x: 0, y: 0 }, kind: 'eave' },
    { id: 'right', start: { x: 6000, y: 0 }, kind: 'eave' },
    { id: 'left', start: { x: 3000, y: 5000 }, kind: 'eave' },
  ]
}

function kindsRecord(...kinds: RoofEdgeKind[]): Record<string, RoofEdgeKind> {
  const ids = ['south', 'east', 'north', 'west']
  return Object.fromEntries(kinds.map((kind, index) => [ids[index], kind]))
}

describe('roofFormOf', () => {
  it('reads the hip, gable, and shed samples as their forms', () => {
    expect(roofFormOf(sampleRoof(HIP_KINDS).outline)).toBe('hip')
    expect(roofFormOf(sampleRoof(GABLE_KINDS).outline)).toBe('gable')
    expect(roofFormOf(sampleRoof(SHED_KINDS).outline)).toBe('shed')
  })

  it('reads a gable whose eaves are the other pair of edges as a gable', () => {
    const outline = sampleRoof({
      south: 'gable',
      east: 'eave',
      north: 'gable',
      west: 'eave',
    }).outline

    expect(roofFormOf(outline)).toBe('gable')
  })

  it('reads two adjacent gables and two eaves as mixed', () => {
    const outline = sampleRoof({
      south: 'gable',
      east: 'gable',
      north: 'eave',
      west: 'eave',
    }).outline

    expect(roofFormOf(outline)).toBe('mixed')
  })

  it('reads three eaves and one abutting edge as mixed', () => {
    const outline = sampleRoof({ north: 'abutting' }).outline

    expect(roofFormOf(outline)).toBe('mixed')
  })

  it('reads a triangle of eaves as a hip', () => {
    expect(roofFormOf(triangle())).toBe('hip')
  })
})

describe('roofFormsFor', () => {
  it('offers the hip, gable, and shed forms to a four-edge outline', () => {
    const forms: RoofForm[] = roofFormsFor(sampleRoof().outline)

    expect(forms).toEqual(['hip', 'gable', 'shed'])
  })

  it('offers only the hip and shed forms to a triangle', () => {
    expect(roofFormsFor(triangle())).toEqual(['hip', 'shed'])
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

  it('makes the first edge the eave and the rest gables for the shed form', () => {
    expect(edgeKindsForForm(sampleRoof().outline, 'shed')).toEqual(
      kindsRecord('eave', 'gable', 'gable', 'gable'),
    )
  })

  it('refuses the gable form on a triangle, which still takes the hip form', () => {
    expect(edgeKindsForForm(triangle(), 'hip')).toEqual({
      base: 'eave',
      right: 'eave',
      left: 'eave',
    })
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
