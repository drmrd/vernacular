import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../../model/porch'
import type { Project } from '../../model/types'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { setPorchOutline } from './porch-commands'
import {
  GROUND_FLOOR_ID,
  clockwiseSampleOutline,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
} from './porch-commands-test-support'

const LENGTH_MM = 6000
const DEPTH_MM = 2400
const LONGER_MM = 7000
const STORED_POSITION_MM = 5000
const WOUND_POSITION_MM = 1000

/** The sample rectangle `lengthMm` long, counterclockwise, its south edge named `southId`. */
function rectangle(lengthMm = LENGTH_MM, southId = 'south'): PorchEdge[] {
  return [
    { id: southId, start: { x: 0, y: 0 }, kind: 'open' },
    { id: 'east', start: { x: lengthMm, y: 0 }, kind: 'open' },
    { id: 'north', start: { x: lengthMm, y: DEPTH_MM }, kind: 'attached' },
    { id: 'west', start: { x: 0, y: DEPTH_MM }, kind: 'open' },
  ]
}

/** Five corners with the fifth pushed inward, so the outline is not convex. */
function dentedOutline(): PorchEdge[] {
  const corners = [
    { x: 0, y: 0 },
    { x: LENGTH_MM, y: 0 },
    { x: LENGTH_MM, y: DEPTH_MM },
    { x: LENGTH_MM / 2, y: DEPTH_MM / 2 },
    { x: 0, y: DEPTH_MM },
  ]
  return corners.map((start, index) => ({
    id: ['south', 'east', 'north', 'dent', 'west'][index] ?? `edge-${index}`,
    start,
    kind: index === 2 ? 'attached' : 'open',
  }))
}

function porchOnGround(project: Project): Porch | undefined {
  return groundPorches(project)?.find((porch) => porch.id === 'porch-sample')
}

function outlineAfterSetting(stored: Porch, outline: PorchEdge[]): Porch | undefined {
  const project = projectWithPorches({ ground: [stored] })
  porchDispatcher(project).dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outline))
  return porchOnGround(project)
}

// A file can store a porch that breaks a rule of the loop, and setting a valid outline is how
// the owner repairs it. The edit checks the new outline, never the one it replaces.
describe('setPorchOutline on a porch whose stored outline breaks a rule', () => {
  it.each([
    { label: 'is not convex', outline: dentedOutline() },
    { label: 'has only two edges', outline: rectangle().slice(0, 2) },
  ])('stores a valid outline over a stored outline that $label', ({ outline }) => {
    const stored = samplePorch({ outline })

    const result = outlineAfterSetting(stored, rectangle())

    expect(result).toEqual({ ...stored, outline: rectangle() })
  })

  it('keeps an off-center flight in place when the stored outline has no area', () => {
    const flight = { ...samplePorch().steps[0]!, edgeId: 'south', position: WOUND_POSITION_MM }
    const stored = samplePorch({ outline: rectangle().slice(0, 2), steps: [flight] })

    const result = outlineAfterSetting(stored, rectangle())

    expect(result?.steps).toEqual([flight])
  })

  it('places a flight on an edge only the new outline has as it does for a counterclockwise porch', () => {
    const flight = { ...samplePorch().steps[0]!, edgeId: 'south2', position: WOUND_POSITION_MM }
    const clockwise = samplePorch({ outline: clockwiseSampleOutline(), steps: [flight] })
    const counterclockwise = samplePorch({ steps: [flight] })
    const newOutline = rectangle(LENGTH_MM, 'south2')

    const fromClockwise = outlineAfterSetting(clockwise, newOutline)
    const fromCounterclockwise = outlineAfterSetting(counterclockwise, newOutline)

    expect(fromCounterclockwise?.steps).toEqual([flight])
    expect(fromClockwise?.steps).toEqual(fromCounterclockwise?.steps)
  })
})

describe('setPorchOutline on a porch stored clockwise', () => {
  it('measures the flight against the stored edge length, not the new outline length', () => {
    const [flight] = samplePorch().steps
    const stored = samplePorch({
      outline: clockwiseSampleOutline(),
      steps: [{ ...flight!, edgeId: 'south', position: STORED_POSITION_MM }],
    })

    const result = outlineAfterSetting(stored, rectangle(LONGER_MM))

    expect(result?.steps).toEqual([{ ...flight!, edgeId: 'south', position: WOUND_POSITION_MM }])
  })
})
