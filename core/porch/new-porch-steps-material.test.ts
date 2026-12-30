import { describe, expect, it } from 'vitest'
import type { Porch, PorchSteps } from '../model/porch'
import {
  BOTH_WINDINGS,
  porchWithAMasonryAndAPlainFlight,
  samplePorch,
  withStartingFlight,
} from './porch-samples-test-support'
import { woundStoredPorch } from './porch-winding'

function stepsWithNewFlight(porch: Porch): PorchSteps[] {
  const steps = withStartingFlight(porch)
  if (steps === undefined) throw new Error('Expected a new flight')
  return steps
}

function newFlightOf(porch: Porch): PorchSteps {
  const added = stepsWithNewFlight(porch).at(-1)
  if (added === undefined) throw new Error('Expected a new flight')
  return added
}

describe.each(BOTH_WINDINGS)('a new flight on a porch stored %s', (_winding, stored) => {
  it.each(['masonry', 'invented-material'])(
    'starts in the %s of its deck, as stored',
    (deckMaterial) => {
      const porch = stored(samplePorch({ deckMaterial }))

      const added = newFlightOf(porch)

      expect(added.material).toBe(deckMaterial)
    },
  )

  it.each([
    { deck: 'with no material', overrides: {} },
    { deck: 'of wood', overrides: { deckMaterial: 'wood' } },
  ])('stores no material on a deck $deck', ({ overrides }) => {
    const porch = stored(samplePorch(overrides))

    const added = newFlightOf(porch)

    expect('material' in added).toBe(false)
  })

  it('leaves the flights that were there with the material they had', () => {
    const porch = stored(porchWithAMasonryAndAPlainFlight())

    const steps = stepsWithNewFlight(porch)

    expect(steps.slice(0, -1)).toStrictEqual(woundStoredPorch(porch).steps)
  })
})
