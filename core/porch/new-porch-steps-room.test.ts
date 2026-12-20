import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchEdge } from '../model/porch'
import { hasRoomForNewFlight, NEW_PORCH_STEPS_WIDTH_MM, withNewPorchSteps } from './new-porch-steps'
import { woundStoredPorch } from './porch-winding'
import { sampleFlight, samplePorch } from './porch-samples-test-support'
import { outlineWithSouthLength } from './porch-steps-test-support'

const RUNS = 300
const SEED = 20261219
const LONGEST_EDGE_MM = 8000
const SHORTEST_EDGE_MM = 200
const MILLIS = 1000

/** The sample porch with its south edge this long and the given flights on it. */
function porchWithSouthEdge(length: number, flightPositions: readonly number[]): Porch {
  const base = samplePorch({
    steps: flightPositions.map((position, index) =>
      sampleFlight(`flight-${index}`, 'south', position),
    ),
  })
  return { ...base, outline: outlineWithSouthLength(base, length) }
}

function southEdgeOf(porch: Porch): PorchEdge {
  const edge = woundStoredPorch(porch).outline.find((candidate) => candidate.id === 'south')
  if (edge === undefined) throw new Error('Expected the south edge')
  return edge
}

const edgeLengths = fc.oneof(
  fc.integer({ min: SHORTEST_EDGE_MM, max: LONGEST_EDGE_MM }),
  fc
    .integer({ min: -3 * MILLIS, max: 3 * MILLIS })
    .map((micrometers) => NEW_PORCH_STEPS_WIDTH_MM + micrometers / MILLIS),
)

describe('whether the south edge has room for another flight', () => {
  it('is the same for hasRoomForNewFlight and for a click that places a flight at the start', () => {
    const porch = porchWithSouthEdge(NEW_PORCH_STEPS_WIDTH_MM - 1.5 * LENGTH_TOLERANCE_MM, [])

    const room = hasRoomForNewFlight(woundStoredPorch(porch), southEdgeOf(porch))
    const placed = withNewPorchSteps(porch, { edgeId: 'south', position: 0 })

    expect(placed !== undefined).toBe(room)
  })

  it('is the same for hasRoomForNewFlight and for a click anywhere on the edge, flights or none', () => {
    fc.assert(
      fc.property(
        edgeLengths,
        fc.array(fc.integer({ min: 0, max: LONGEST_EDGE_MM }), { maxLength: 2 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (length, flightPositions, fraction) => {
          const porch = porchWithSouthEdge(length, flightPositions)
          const room = hasRoomForNewFlight(woundStoredPorch(porch), southEdgeOf(porch))
          const clicks = [0, length / 2, length, fraction * length]

          for (const position of clicks) {
            const placed = withNewPorchSteps(porch, { edgeId: 'south', position })
            expect(placed !== undefined).toBe(room)
          }
        },
      ),
      { numRuns: RUNS, seed: SEED },
    )
  })
})
