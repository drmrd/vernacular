import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import { porchBeams, porchCeiling } from './porch-beam-ceiling'
import { porchAprons, porchArea, porchDeck } from './porch-deck'
import { derivePorchGeometry, type PorchGeometry } from './porch-geometry'
import { porchLevels } from './porch-levels'
import { porchRailing } from './porch-railing'
import { porchRoof } from './porch-roof'
import { checkedPorch } from './porch-rules'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'
import { porchFlights } from './porch-steps'
import { porchColumns, porchPiers } from './porch-supports'

const CONTEXT = SAMPLE_PORCH_CONTEXT
const COLUMN_COUNT = 6
const BEAM_COUNT = 3
const ROOF_FACE_COUNT = 3
const RAILING_RUN_COUNT = 4
const APRON_COUNT = 3
const FLIGHT_CENTER_MM = 1000
const MIRRORED_FLIGHT_CENTER_MM = 5000

const FIELDS = [
  'porchId',
  'area',
  'levels',
  'deck',
  'aprons',
  'columns',
  'piers',
  'beams',
  'ceiling',
  'railings',
  'flights',
  'roof',
] as const satisfies readonly (keyof PorchGeometry)[]

function expectedGeometry(candidate: Porch): PorchGeometry {
  const porch = checkedPorch(candidate)
  const levels = porchLevels(porch, CONTEXT)
  const ceiling = porchCeiling(porch, levels)
  const roof = porchRoof(porch)
  return {
    porchId: porch.id,
    area: porchArea(porch),
    levels,
    deck: porchDeck(porch, levels),
    aprons: porchAprons(porch, levels),
    columns: porchColumns(porch, levels),
    piers: porchPiers(porch, levels),
    beams: porchBeams(porch, levels),
    railings: porchRailing(porch, levels),
    flights: porchFlights(porch, levels),
    ...(ceiling === undefined ? {} : { ceiling }),
    ...(roof === undefined ? {} : { roof: deriveRoofGeometry(roof, CONTEXT.floor) }),
  }
}

function derived(porch: Porch): PorchGeometry {
  return derivePorchGeometry(porch, CONTEXT)
}

function without(porch: Porch, ...keys: ('roof' | 'supports')[]): Porch {
  const copy = { ...porch }
  for (const key of keys) delete copy[key]
  return copy
}

/** The same porch wound clockwise: edges in reverse order, each starting where it used to end. */
function clockwiseForm(porch: Porch): Porch {
  const outline = porch.outline
    .map((edge, index, edges) => ({
      ...edge,
      start: edges[(index + 1) % edges.length]?.start ?? edge.start,
    }))
    .reverse()
  return { ...porch, outline }
}

function withFlightCenteredAt(position: number): Porch {
  const sample = samplePorch()
  return { ...sample, steps: sample.steps.map((flight) => ({ ...flight, position })) }
}

describe('derivePorchGeometry on the sample porch', () => {
  it.each(FIELDS)('gives the %s that its own derivation gives', (field) => {
    expect(derived(samplePorch())[field]).toEqual(expectedGeometry(samplePorch())[field])
  })

  it('has the deck, six columns and piers, three beams, a ceiling, four railing runs, one flight, and a roof', () => {
    const geometry = derived(samplePorch())

    expect(geometry.deck).toBeDefined()
    expect(geometry.aprons).toHaveLength(APRON_COUNT)
    expect(geometry.columns).toHaveLength(COLUMN_COUNT)
    expect(geometry.piers).toHaveLength(COLUMN_COUNT)
    expect(geometry.beams).toHaveLength(BEAM_COUNT)
    expect(geometry.ceiling).toBeDefined()
    expect(geometry.railings).toHaveLength(RAILING_RUN_COUNT)
    expect(geometry.flights).toHaveLength(1)
    expect(geometry.roof?.faces).toHaveLength(ROOF_FACE_COUNT)
  })

  it('gives a clockwise outline the geometry of the same porch wound counterclockwise, flights in place', () => {
    const clockwise = derived(clockwiseForm(withFlightCenteredAt(FLIGHT_CENTER_MM)))

    expect(clockwise).toEqual(derived(withFlightCenteredAt(MIRRORED_FLIGHT_CENTER_MM)))
  })
})

describe('derivePorchGeometry on a porch that breaks a rule', () => {
  it('gives an empty geometry for a porch id with a colon, not an error', () => {
    const geometry = derived(samplePorch({ id: 'porch:sample' }))

    expect(geometry.porchId).toBe('porch:sample')
    expect(geometry.area).toBe(0)
    expect(geometry.levels).toEqual(porchLevels(samplePorch({ id: 'porch:sample' }), CONTEXT))
    expect(geometry).not.toHaveProperty('deck')
    expect(geometry).not.toHaveProperty('ceiling')
    expect(geometry).not.toHaveProperty('roof')
    for (const list of [
      geometry.aprons,
      geometry.columns,
      geometry.piers,
      geometry.beams,
      geometry.railings,
      geometry.flights,
    ]) {
      expect(list).toEqual([])
    }
  })
})

describe('derivePorchGeometry on a porch in parts', () => {
  it('keeps the columns, piers, beams, and railing of an open frame, and adds no ceiling or roof', () => {
    const frame = derived(without(samplePorch(), 'roof'))
    const sample = derived(samplePorch())

    expect(frame.columns).toEqual(sample.columns)
    expect(frame.piers).toEqual(sample.piers)
    expect(frame.beams).toEqual(sample.beams)
    expect(frame.railings).toEqual(sample.railings)
    expect(frame).not.toHaveProperty('ceiling')
    expect(frame).not.toHaveProperty('roof')
  })

  it('gives a stoop its deck, aprons, railing, and flight, and no support, beam, ceiling, or roof', () => {
    const stoop = derived(without(samplePorch(), 'roof', 'supports'))

    expect(stoop.deck).toBeDefined()
    expect(stoop.aprons).toHaveLength(APRON_COUNT)
    expect(stoop.railings.length).toBeGreaterThan(0)
    expect(stoop.flights).toHaveLength(1)
    expect(stoop.columns).toEqual([])
    expect(stoop.piers).toEqual([])
    expect(stoop.beams).toEqual([])
    expect(stoop).not.toHaveProperty('ceiling')
    expect(stoop).not.toHaveProperty('roof')
  })
})
