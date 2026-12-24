import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import { startingFlightPlace, withNewPorchSteps } from './new-porch-steps'
import {
  bayAndArmPorch,
  entryBayPorch,
  insideCornerPorch,
  teePorch,
  threeSidedPorch,
  wrapAroundPorch,
} from './porch-inside-corner-samples-test-support'
import {
  clockwiseForm,
  porchWithFlightOnEveryOpenSide,
  porchWithNoRoomForAFlight,
  sampleFlight,
  samplePorch,
  storedFrom,
} from './porch-samples-test-support'
import { outlineWithSouthLength } from './porch-steps-test-support'

const SAMPLE_LENGTH_MM = 6000
const SQUARE_SIDE_MM = 2400
const NEAR_THE_FRONT_START_MM = 1000
const WRAP_AROUND_FRONT_LENGTH_MM = 12000
const FLIGHT_WIDTH_MM = 1200
const EARLIER_STRETCH_MIDDLE_MM = 1200
const TEE_EAST_END_MM = 8000
const BAY_START_MM = 2000

function emptyPorch(): Porch {
  return samplePorch({ steps: [] })
}

function squarePorch(): Porch {
  const porch = emptyPorch()
  return { ...porch, outline: outlineWithSouthLength(porch, SQUARE_SIDE_MM) }
}

describe('the starting place of a flight of porch steps', () => {
  it('is the middle of the longest open edge of a porch with no flight', () => {
    expect(startingFlightPlace(emptyPorch())).toEqual({
      edgeId: 'south',
      position: SAMPLE_LENGTH_MM / 2,
    })
  })

  it('is in the free stretch of a long front edge that holds a flight, not on a shorter edge with none', () => {
    const front = sampleFlight('front-steps', 'south', NEAR_THE_FRONT_START_MM)
    const porch = wrapAroundPorch({ steps: [front] })

    const freeStretchStart = NEAR_THE_FRONT_START_MM + FLIGHT_WIDTH_MM / 2
    expect(startingFlightPlace(porch)).toEqual({
      edgeId: 'south',
      position: (freeStretchStart + WRAP_AROUND_FRONT_LENGTH_MM) / 2,
    })
  })

  it('goes to the edge first in the outline when two edges are as long', () => {
    const porch = squarePorch()

    expect(startingFlightPlace(porch)).toEqual({
      edgeId: 'south',
      position: SQUARE_SIDE_MM / 2,
    })
    expect(startingFlightPlace(storedFrom(porch, 1))).toEqual({
      edgeId: 'east',
      position: SQUARE_SIDE_MM / 2,
    })
  })

  it('goes to the stretch earlier along the edge when two stretches are as long', () => {
    expect(startingFlightPlace(porchWithFlightOnEveryOpenSide())).toEqual({
      edgeId: 'south',
      position: EARLIER_STRETCH_MIDDLE_MM,
    })
  })

  it('is nothing when no open edge has room for a flight', () => {
    expect(startingFlightPlace(porchWithNoRoomForAFlight())).toBeUndefined()
  })

  it('is the same place for a porch stored clockwise', () => {
    expect(startingFlightPlace(clockwiseForm(emptyPorch()))).toEqual(
      startingFlightPlace(emptyPorch()),
    )
    expect(startingFlightPlace(clockwiseForm(porchWithFlightOnEveryOpenSide()))).toEqual(
      startingFlightPlace(porchWithFlightOnEveryOpenSide()),
    )
  })

  it.each([
    ['a porch with no flight', emptyPorch()],
    ['the sample porch', samplePorch()],
    ['a wrap-around porch', wrapAroundPorch()],
    ['a three-sided porch', threeSidedPorch()],
    ['a porch in the angle of an L-shaped house', insideCornerPorch()],
    ['a porch with an entry bay', entryBayPorch()],
    ['a tee-shaped porch', teePorch(TEE_EAST_END_MM)],
    ['a porch with a bay and an arm', bayAndArmPorch(BAY_START_MM)],
    ['a porch with a flight on every open side', porchWithFlightOnEveryOpenSide()],
  ])('is a place a flight fits, for %s', (_name, porch) => {
    const place = startingFlightPlace(porch)

    expect(place).toBeDefined()
    expect(place === undefined ? undefined : withNewPorchSteps(porch, place)).toBeDefined()
  })
})
