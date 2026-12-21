import { describe, expect, it, vi } from 'vitest'
import type { Point, Rejection } from '../../../core'
import { rejectedOutcome } from '../../plan/rejected-outcome-test-support'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { activeToolName, clickAddSteps, mountSelectedPorch } from './porch-steps-test-support'
import { EAST_OUT } from './porch-tool-test-support'

const REFUSAL: Rejection<'porch/steps-overlap'> = {
  rule: 'porch/steps-overlap',
  message: 'Two flights of steps on one side must not overlap',
  detail: null,
}

/** A press 20 mm outside the edge opposite the wall, where a flight fits. */
const BESIDE_FAR_EDGE: Point = { x: 2000, y: EAST_OUT.y - 20 }

describe('a flight the Porch steps tool adds when a rule refuses the command', () => {
  it('shows the sentence of the rule, keeps the tool armed, and does not say "Steps added"', async () => {
    const { session, pressAt, storedPorch, porch } = mountSelectedPorch()
    await clickAddSteps()
    vi.spyOn(session, 'dispatch').mockReturnValue(rejectedOutcome(REFUSAL))

    pressAt(BESIDE_FAR_EDGE)

    expect(storedPorch()).toStrictEqual(porch)
    expect(planNotice()).toBe(REFUSAL.message)
    expect(liveRegionText()).toBe(REFUSAL.message)
    expect(activeToolName()).toBe('Add steps')
  })
})
