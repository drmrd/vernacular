import { describe, expect, it } from 'vitest'
import type { Porch, PorchSteps } from '../model/porch'
import {
  NEW_PORCH_STEPS_TREAD_DEPTH_MM,
  NEW_PORCH_STEPS_WIDTH_MM,
  withNewPorchSteps,
} from './new-porch-steps'
import { samplePorch } from './porch-samples-test-support'
import { outlineWithSouthLength } from './porch-steps-test-support'

const SHORT_SOUTH_EDGE_MM = 800
const POSITION_NEAR_START_MM = 200
const POSITION_ON_EXISTING_FLIGHT_MM = 3200

function emptyPorch(): Porch {
  return samplePorch({ steps: [] })
}

function lastOf(steps: PorchSteps[] | undefined): PorchSteps {
  const added = steps?.at(-1)
  if (added === undefined) throw new Error('Expected a new flight')
  return added
}

describe('withNewPorchSteps with a place', () => {
  it('centers a full-width flight at the place given on that open edge', () => {
    const added = lastOf(withNewPorchSteps(emptyPorch(), { edgeId: 'south', position: 1500 }))

    expect(added).toMatchObject({
      edgeId: 'south',
      position: 1500,
      width: NEW_PORCH_STEPS_WIDTH_MM,
      treadDepth: NEW_PORCH_STEPS_TREAD_DEPTH_MM,
    })
  })

  it('moves a flight placed near the edge start flush with the start', () => {
    const added = lastOf(
      withNewPorchSteps(emptyPorch(), { edgeId: 'south', position: POSITION_NEAR_START_MM }),
    )

    expect(added.position).toBe(NEW_PORCH_STEPS_WIDTH_MM / 2)
  })

  it('makes the flight as wide as an edge shorter than the default width, and centers it', () => {
    const porch = emptyPorch()
    const short = { ...porch, outline: outlineWithSouthLength(porch, SHORT_SOUTH_EDGE_MM) }

    const added = lastOf(withNewPorchSteps(short, { edgeId: 'south', position: 100 }))

    expect(added.width).toBe(SHORT_SOUTH_EDGE_MM)
    expect(added.position).toBe(SHORT_SOUTH_EDGE_MM / 2)
  })

  it('slides the new flight clear of a flight already on the edge', () => {
    const porch = samplePorch()
    const [existing] = porch.steps

    const steps = withNewPorchSteps(porch, {
      edgeId: 'south',
      position: POSITION_ON_EXISTING_FLIGHT_MM,
    })

    expect(steps?.[0]).toEqual(existing)
    const existingEnd = (existing?.position ?? 0) + (existing?.width ?? 0) / 2
    const added = lastOf(steps)
    expect(added.position - added.width / 2).toBeGreaterThanOrEqual(existingEnd)
  })

  it('adds no flight on an attached edge', () => {
    expect(withNewPorchSteps(emptyPorch(), { edgeId: 'north', position: 3000 })).toBeUndefined()
  })

  it('adds no flight on an edge the porch does not have', () => {
    expect(
      withNewPorchSteps(emptyPorch(), { edgeId: 'no-such-edge', position: 3000 }),
    ).toBeUndefined()
  })

  it('still puts the flight at the middle of the longest free open edge with no place given', () => {
    const added = lastOf(withNewPorchSteps(emptyPorch()))

    expect(added).toMatchObject({ edgeId: 'south', position: 3000 })
  })

  it('gives each new flight a fresh id', () => {
    const at = { edgeId: 'south', position: 1500 }

    const first = lastOf(withNewPorchSteps(emptyPorch(), at))
    const second = lastOf(withNewPorchSteps(emptyPorch(), at))

    expect(first.id).not.toBe(second.id)
  })
})
