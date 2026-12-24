import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { flightCenter } from './porch-steps-ghost-test-support'
import {
  clickAddSteps,
  mountSelectedPorch,
  porchAgainstTheFrontWall,
} from './porch-steps-test-support'
import { EAST_OUT, WEST_ON_FACE } from './porch-tool-test-support'

afterEach(cleanup)

const OUTSIDE_MM = 20
const CENTER_PRECISION = -1

/** The porch exactly as the Porch tool places it against the front wall. */
function placedPorch() {
  return porchAgainstTheFrontWall([
    WEST_ON_FACE,
    { x: EAST_OUT.x, y: WEST_ON_FACE.y },
    EAST_OUT,
    { x: WEST_ON_FACE.x, y: EAST_OUT.y },
  ])
}

const flightGroups = () => screen.queryAllByRole('group', { name: /^\w+ steps( \d+)?$/ })

describe('the first flight of a porch the Porch tool placed', () => {
  it('stands where the press puts it, and its name has no number', async () => {
    const press: Point = { x: 2000, y: EAST_OUT.y - OUTSIDE_MM }
    const { pressAt, storedPorch } = mountSelectedPorch(placedPorch())
    expect(flightGroups()).toHaveLength(0)

    await clickAddSteps()
    pressAt(press)

    const stored = storedPorch()!
    expect(stored.steps).toHaveLength(1)
    expect(flightCenter(stored, stored.steps[0]!).x).toBeCloseTo(press.x, CENTER_PRECISION)
    expect(screen.getByRole('group', { name: 'South steps' })).toBeInTheDocument()
    expect(flightGroups()).toHaveLength(1)
  })
})
