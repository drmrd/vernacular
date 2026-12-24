import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { candidateFlight, flightCandidate } from './flight-candidate'
import { defined, expectPointsNear } from './new-flight-preview-test-support'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const SNAP_RADIUS_MM = 1
const SAMPLE_RUN_MM = 840
const MIDDLE_OF_THE_DEPTH_MM = 1200
const MIDDLE_OF_THE_LENGTH_MM = 3000
const HALF_WIDTH_MM = 600

/** The sample porch with no flight and an open south and north side, the east and west attached. */
function porchOpenOnTheSouthAndTheNorth(): Porch {
  const base = samplePorch({ steps: [] })
  const attachedEdgeIds = ['east', 'west']
  return {
    ...base,
    outline: base.outline.map((edge) => ({
      ...edge,
      kind: attachedEdgeIds.includes(edge.id) ? 'attached' : 'open',
    })),
  }
}

describe('a floating flight over a point equally far from two open sides', () => {
  it('turns as the flight of the side first in the outline', () => {
    const aim: Point = { x: MIDDLE_OF_THE_LENGTH_MM, y: MIDDLE_OF_THE_DEPTH_MM }

    const candidate = defined(
      flightCandidate(
        porchOpenOnTheSouthAndTheNorth(),
        { point: aim, snapRadiusMm: SNAP_RADIUS_MM, lift: 0 },
        SAMPLE_PORCH_CONTEXT,
      ),
      'a flight candidate',
    )

    expect(candidate.kind).toBe('floating')
    expectPointsNear(candidateFlight(candidate).span, [
      { x: aim.x - HALF_WIDTH_MM, y: aim.y + SAMPLE_RUN_MM },
      { x: aim.x + HALF_WIDTH_MM, y: aim.y + SAMPLE_RUN_MM },
    ])
  })
})
