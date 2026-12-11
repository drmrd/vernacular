import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import { samplePorch } from './porch-samples-test-support'
import { porchColumnPositions, porchEdgeStations } from './porch-stations'

const SPACING_EQUAL_TO_GAP_MM = 2100
const DEGREES_PER_STEP = 0.5
const STEPS_PER_TURN = 720

function rotated(porch: Porch, degrees: number): Porch {
  const angle = (degrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return {
    ...porch,
    outline: porch.outline.map((edge) => ({
      ...edge,
      start: {
        x: edge.start.x * cos - edge.start.y * sin,
        y: edge.start.x * sin + edge.start.y * cos,
      },
    })),
  }
}

function withSpacing(porch: Porch, maximumSpacing: number): Porch {
  if (!porch.supports) throw new Error('the sample porch has supports')
  return { ...porch, supports: { ...porch.supports, maximumSpacing } }
}

function stationCounts(porch: Porch): number[] {
  return porchEdgeStations(porch).map((edge) => edge.stations.length)
}

describe('the bays of a rotated porch', () => {
  it('keeps the columns of a gap that equals the maximum spacing under every rotation', () => {
    const porch = withSpacing(samplePorch(), SPACING_EQUAL_TO_GAP_MM)
    const expectedCounts = stationCounts(porch)
    const expectedColumns = porchColumnPositions(porch).length

    const splitAt = Array.from({ length: STEPS_PER_TURN }, (_, step) => step * DEGREES_PER_STEP)
      .map((degrees) => ({ degrees, turned: rotated(porch, degrees) }))
      .filter(
        ({ turned }) =>
          porchColumnPositions(turned).length !== expectedColumns ||
          stationCounts(turned).join() !== expectedCounts.join(),
      )
      .map(({ degrees }) => degrees)

    expect(splitAt).toEqual([])
  })
})
