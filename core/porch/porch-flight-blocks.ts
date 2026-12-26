import type { Point } from '../model/types'
import type { PorchFlight } from './porch-steps'

/** One upright block of a flight, in heights above the floor, footprint counterclockwise. */
export interface PorchFlightBlock {
  footprint: Point[]
  bottom: number
  top: number
}

/** One block for each tread, or for a slabbed tread its slab and then its base, deck side first. */
export function flightBlocks(flight: PorchFlight): PorchFlightBlock[] {
  const { bottom } = flight
  return flight.treads.flatMap(({ corners, top, slab }) =>
    slab === undefined
      ? [{ footprint: corners, bottom, top }]
      : [
          { footprint: slab.corners, bottom: slab.bottom, top },
          { footprint: slab.base, bottom, top: slab.bottom },
        ],
  )
}
