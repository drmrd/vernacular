import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import { startingFlightPoint } from './new-porch-steps'
import {
  EVERY_STORED_FORM,
  porchWithFlightOnEveryOpenSide,
  porchWithNoRoomForAFlight,
  samplePorch,
  SAMPLE_PORCH_LENGTH_MM,
  storedFrom,
} from './porch-samples-test-support'
import { outlineWithSouthLength } from './porch-steps-test-support'

const SQUARE_SIDE_MM = 2400
const EARLIER_STRETCH_MIDDLE_MM = 1200

/** The sample porch with no flight, its south edge as long as its east one, stored from the east. */
function squarePorchStoredFromTheEastEdge(): Porch {
  const porch = samplePorch({ steps: [] })
  return storedFrom({ ...porch, outline: outlineWithSouthLength(porch, SQUARE_SIDE_MM) }, 1)
}

describe('the point in plan where a new flight of porch steps starts', () => {
  it.each(EVERY_STORED_FORM)(
    'is the middle of the longest open edge of a porch with no flight, stored %s',
    (_form, stored) => {
      expect(startingFlightPoint(stored(samplePorch({ steps: [] })))).toEqual({
        x: SAMPLE_PORCH_LENGTH_MM / 2,
        y: 0,
      })
    },
  )

  it.each(EVERY_STORED_FORM)(
    'is the middle of the free stretch the starting place chose, stored %s',
    (_form, stored) => {
      expect(startingFlightPoint(stored(porchWithFlightOnEveryOpenSide()))).toEqual({
        x: EARLIER_STRETCH_MIDDLE_MM,
        y: 0,
      })
    },
  )

  it('runs along the edge from its start, on an edge that is not the south one', () => {
    expect(startingFlightPoint(squarePorchStoredFromTheEastEdge())).toEqual({
      x: SQUARE_SIDE_MM,
      y: SQUARE_SIDE_MM / 2,
    })
  })

  it('is nothing when no open edge has room for a flight', () => {
    expect(startingFlightPoint(porchWithNoRoomForAFlight())).toBeUndefined()
  })
})
