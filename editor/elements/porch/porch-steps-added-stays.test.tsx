import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { removePorch, type Point } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID } from '../roof/roof-tool-test-support'
import { clickAddSteps, mountSelectedPorch } from './porch-steps-test-support'
import { EAST_OUT } from './porch-tool-test-support'

afterEach(cleanup)

/** A press 20 mm outside the edge opposite the wall, at x = 2000. */
const BESIDE_FAR_EDGE: Point = { x: 2000, y: EAST_OUT.y - 20 }
const ELSEWHERE_ON_THE_PLAN: Point = { x: 3000, y: -1000 }

async function mountWithStepsAdded() {
  const mounted = mountSelectedPorch()
  await clickAddSteps()
  mounted.pressAt(BESIDE_FAR_EDGE)
  expect(liveRegionText()).toBe('Steps added')
  return mounted
}

describe('"Steps added" under Select', () => {
  it('stays when the pointer moves over the plan', async () => {
    const { moveTo } = await mountWithStepsAdded()

    moveTo(ELSEWHERE_ON_THE_PLAN)

    expect(liveRegionText()).toBe('Steps added')
  })

  it('gives way to "Selection cleared" when the porch is removed', async () => {
    const { session, porch } = await mountWithStepsAdded()

    act(() => void session.dispatch(removePorch(GROUND_FLOOR_ID, porch.id)))

    expect(liveRegionText()).toBe('Selection cleared')
  })
})
