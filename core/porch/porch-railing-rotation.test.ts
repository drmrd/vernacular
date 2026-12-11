import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import { porchLevels } from './porch-levels'
import { porchRailing } from './porch-railing'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'
import { acceptedPorch } from './porch-rules'

// Puts the flight where the first south run is exactly 100 + 10 x 140 mm clear, so the spacing
// divides it exactly and rotation noise decides the count.
const FLIGHT_POSITION_MM = 2550
const EXACT_FIT_BALUSTER_COUNT = 10
const DEGREES_PER_TURN = 360
const SAMPLE_STEPS_WIDTH_MM = 1200
const SAMPLE_TREAD_DEPTH_MM = 280

function rotated(porch: Porch, degrees: number): Porch {
  const angle = (degrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const turned = {
    ...porch,
    outline: porch.outline.map((edge) => ({
      ...edge,
      start: {
        x: edge.start.x * cos - edge.start.y * sin,
        y: edge.start.x * sin + edge.start.y * cos,
      },
    })),
  }
  const accepted = acceptedPorch(turned)
  if (!accepted) throw new Error(`the porch is rejected at ${degrees} degrees`)
  return accepted
}

function balusterCounts(porch: Porch): number[] {
  return porchRailing(porch, porchLevels(porch, SAMPLE_PORCH_CONTEXT)).map(
    (run) => run.balusters.length,
  )
}

describe('the balusters of a rotated porch', () => {
  it('keeps the baluster count of every run under every whole-degree rotation', () => {
    const porch = samplePorch({
      steps: [
        {
          id: 'front-steps',
          edgeId: 'south',
          position: FLIGHT_POSITION_MM,
          width: SAMPLE_STEPS_WIDTH_MM,
          treadDepth: SAMPLE_TREAD_DEPTH_MM,
        },
      ],
    })
    const expectedCounts = balusterCounts(porch)
    expect(expectedCounts).toContain(EXACT_FIT_BALUSTER_COUNT)

    const changedAt = Array.from({ length: DEGREES_PER_TURN }, (_, degrees) => degrees).filter(
      (degrees) => balusterCounts(rotated(porch, degrees)).join() !== expectedCounts.join(),
    )

    expect(changedAt).toEqual([])
  })
})
