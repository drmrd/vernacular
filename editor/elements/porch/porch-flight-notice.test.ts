import { describe, expect, it } from 'vitest'
import { settledFlight, type HouseSolidKind, type PorchSteps } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import {
  BESIDE,
  block,
  contextOf,
  contextWith,
  house,
  porchOf,
  SIDE_STEPS,
} from '../../../core/porch/flight-beside-house-test-support'
import { porchFlightNotice } from './porch-flight-notice'

const PORCH = porchOf(BESIDE, [SIDE_STEPS])
const BESIDE_THE_BAY = contextOf(house([southBay()]))
/** Where the command puts `SIDE_STEPS` beside the sample bay. */
const PLACE_BESIDE_THE_BAY_MM = 1049.93
const CLEAR_PLACE_MM = 700

const NAMES: [HouseSolidKind, string][] = [
  ['bay', 'a bay window'],
  ['wall', 'a wall of the house'],
  ['chimney', 'a chimney'],
]

const clearFlight: PorchSteps = { ...SIDE_STEPS, position: CLEAR_PLACE_MM }

/** A context with one solid of the kind, where `SIDE_STEPS` would run into it. */
function inTheWay(kind: HouseSolidKind) {
  return contextWith(block([2100, 3000, -700, -500], { kind }))
}

function movedClearOfTheBay(): PorchSteps {
  const moved = settledFlight(PORCH, SIDE_STEPS, BESIDE_THE_BAY).flight!
  expect(moved.position).toBeCloseTo(PLACE_BESIDE_THE_BAY_MM, 1)
  return moved
}

describe('the sentence of a flight of porch steps and the house', () => {
  it('is absent for a clear flight that no field has asked for', () => {
    expect(porchFlightNotice({ stored: clearFlight }, PORCH, BESIDE_THE_BAY)).toBeUndefined()
  })

  it.each(NAMES)('says to move or remove a flight that runs into the %s', (kind, name) => {
    const notice = porchFlightNotice({ stored: SIDE_STEPS }, PORCH, inTheWay(kind))

    expect(notice).toBe(`These steps run into ${name}. Move or remove them.`)
  })

  it.each(NAMES)(
    'says that the flight moved while it stands clear of the %s, where the asked one was put',
    (kind, name) => {
      const context = inTheWay(kind)
      const stored = settledFlight(PORCH, SIDE_STEPS, context).flight!

      const notice = porchFlightNotice({ stored, asked: SIDE_STEPS }, PORCH, context)

      expect(notice).toBe(`Moved to the nearest place clear of ${name}.`)
    },
  )

  it('is absent once the flight stands elsewhere, as after an undo', () => {
    const flight = { stored: clearFlight, asked: SIDE_STEPS }

    expect(porchFlightNotice(flight, PORCH, BESIDE_THE_BAY)).toBeUndefined()
  })

  it('is absent once the bay the flight moved clear of is gone', () => {
    const flight = { stored: movedClearOfTheBay(), asked: SIDE_STEPS }

    expect(porchFlightNotice(flight, PORCH, contextOf(house()))).toBeUndefined()
  })

  it('is absent for a flight that stands as it was asked for', () => {
    const flight = { stored: clearFlight, asked: clearFlight }

    expect(porchFlightNotice(flight, PORCH, BESIDE_THE_BAY)).toBeUndefined()
  })
})
