import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import type { Porch, PorchSteps } from '../model/porch'
import { porchSceneNode, type PorchNodeContext } from '../scene/porch-scene-node'
import { porchDeck } from './porch-deck'
import { porchLevels } from './porch-levels'
import {
  porchWithAMasonryAndAPlainFlight,
  SAMPLE_PORCH_CONTEXT,
  sampleFlight,
  samplePorch,
} from './porch-samples-test-support'
import { porchFlights } from './porch-steps'

const DECK_LEVEL_GRADE_MM = -450
const FRONT_STEPS_POSITION_MM = 3000

const nodeContext: PorchNodeContext = {
  floor: createFloor('Ground', {
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
}

function frontFlight(material?: string): PorchSteps {
  const flight = sampleFlight('front-steps', 'south', FRONT_STEPS_POSITION_MM)
  return material === undefined ? flight : { ...flight, material }
}

function deckOf(porch: Porch) {
  return porchDeck(porch, porchLevels(porch, SAMPLE_PORCH_CONTEXT))
}

function flightsOf(porch: Porch, gradeElevation = SAMPLE_PORCH_CONTEXT.gradeElevation) {
  return porchFlights(porch, porchLevels(porch, { ...SAMPLE_PORCH_CONTEXT, gradeElevation }))
}

describe('the material of the derived deck of a porch', () => {
  it.each([
    ['no deck material', undefined, 'wood'],
    ['a masonry deck', 'masonry', 'masonry'],
    ['a material this build does not know', 'invented-material', 'wood'],
  ])('resolves %s', (_label, stored, resolved) => {
    const porch = samplePorch(stored === undefined ? {} : { deckMaterial: stored })

    expect(deckOf(porch).material).toBe(resolved)
  })
})

describe('the material of each derived flight of porch steps', () => {
  it('resolves each flight on its own, in the stored order, under a masonry deck', () => {
    const flights = flightsOf(porchWithAMasonryAndAPlainFlight())

    expect(flights.map(({ stepsId, material }) => [stepsId, material])).toEqual([
      ['masonry-steps', 'masonry'],
      ['plain-steps', 'wood'],
    ])
  })

  it.each([
    ['a masonry flight on a deck with no material', 'masonry', 'masonry'],
    ['a material this build does not know', 'invented-material', 'wood'],
  ])('resolves %s', (_label, stored, resolved) => {
    const porch = samplePorch({ steps: [frontFlight(stored)] })

    expect(flightsOf(porch).map((flight) => flight.material)).toEqual([resolved])
  })

  it('keeps the material of a flight with no tread, where the deck is at the grade', () => {
    const porch = samplePorch({ steps: [frontFlight('masonry')] })

    const [flight] = flightsOf(porch, DECK_LEVEL_GRADE_MM)

    expect(flight).toMatchObject({ treads: [], material: 'masonry' })
  })
})

describe('the materials in the scene node of a porch', () => {
  it('carries the material of the deck and of each flight', () => {
    const node = porchSceneNode(porchWithAMasonryAndAPlainFlight(), nodeContext)

    expect(node.deck?.material).toBe('masonry')
    expect(node.flights.map((flight) => flight.material)).toEqual(['masonry', 'wood'])
  })

  it('derives the same deck and flight geometry for masonry as for no material', () => {
    const plain = samplePorch({ steps: [frontFlight()] })
    const masonry = samplePorch({ deckMaterial: 'masonry', steps: [frontFlight('masonry')] })

    expect({ ...deckOf(masonry), material: undefined }).toEqual({
      ...deckOf(plain),
      material: undefined,
    })
    expect(flightsOf(masonry).map((flight) => ({ ...flight, material: undefined }))).toEqual(
      flightsOf(plain).map((flight) => ({ ...flight, material: undefined })),
    )
  })
})
