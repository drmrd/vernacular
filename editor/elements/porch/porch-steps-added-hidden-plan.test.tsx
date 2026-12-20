import { cleanup } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { clickAddSteps, mountSelectedPorch, switchToView } from './porch-steps-test-support'
import { EAST_OUT } from './porch-tool-test-support'

afterEach(cleanup)

/** A press 20 mm outside the edge opposite the wall, at x = 2000. */
const BESIDE_FAR_EDGE: Point = { x: 2000, y: EAST_OUT.y - 20 }

it('does not say "Steps added" again when the 3D-only view hides the plan and the plan comes back', async () => {
  const { pressAt } = mountSelectedPorch()
  await clickAddSteps()
  pressAt(BESIDE_FAR_EDGE)
  expect(liveRegionText()).toBe('Steps added')

  await switchToView('preview')
  await switchToView('plan')

  expect(liveRegionText()).toMatch(/^Selected Porch 1/)
})
