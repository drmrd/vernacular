import { describe, expect, it } from 'vitest'
import type { PorchSteps } from '../model/porch'
import { settledFlight } from './flight-beside-house'
import {
  block,
  contextWith,
  flight,
  porchOf,
  seededNumbers,
} from './flight-beside-house-test-support'
import { withNewPorchSteps } from './new-porch-steps'

const DEFAULT_WIDTH_MM = 1200

/** A porch with flights on its east edge, up to three solids beside it, and a place asked for. */
function randomScene(seed: number) {
  const next = seededNumbers(seed)
  const between = (low: number, high: number) => Math.round(low + next() * (high - low))
  const length = between(800, 5000)
  const southEnd = -75 - length
  const flights: PorchSteps[] = []
  let taken = between(0, 1500)
  for (let index = between(0, 2); index > 0; index -= 1) {
    const width = between(300, 900)
    if (taken + width > length) break
    flights.push(flight('east', taken + width / 2, { id: `flight-${index}`, width }))
    taken += width + between(0, 2000)
  }
  const solids = Array.from({ length: between(0, 3) }, (_, index) => {
    const from = southEnd + between(0, length)
    return block([2100, 3000, from, from + between(50, 1200)], { id: `block-${index}` })
  })
  const width = Math.min(DEFAULT_WIDTH_MM, length)
  return {
    porch: porchOf([0, 2000, southEnd, -75], flights),
    asked: flight('east', between(0, length), { id: 'asked', width }),
    context: contextWith(...solids),
    solidCount: solids.length,
  }
}

const SEEDS = Array.from({ length: 400 }, (_, index) => index + 1)

describe('the place offered to a new flight and the place a flight settles', () => {
  it('exist for the same edges, and the offered flight stays where it is', () => {
    const outcomes = { offered: 0, refused: 0, refusedBySeveral: 0 }
    for (const seed of SEEDS) {
      const { porch, asked, context, solidCount } = randomScene(seed)
      const offered = withNewPorchSteps(porch, asked, context)?.at(-1)
      const settled = settledFlight(porch, asked, context).flight

      expect(offered === undefined, `seed ${seed}`).toBe(settled === undefined)
      if (offered === undefined) {
        outcomes.refused += 1
        if (solidCount > 1) outcomes.refusedBySeveral += 1
        continue
      }
      outcomes.offered += 1
      expect(settledFlight(porch, offered, context).flight, `seed ${seed}`).toBe(offered)
    }

    for (const count of Object.values(outcomes)) expect(count).toBeGreaterThan(20)
  })
})
