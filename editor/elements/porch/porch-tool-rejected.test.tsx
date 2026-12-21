import { describe, expect, it, vi } from 'vitest'
import type { Rejection } from '../../../core'
import { rejectedOutcome } from '../../plan/rejected-outcome-test-support'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { armPorchTool, EAST_OUT, mountPorchTool, WEST_ON_FACE } from './porch-tool-test-support'

const REFUSAL: Rejection<'porch/plate-height'> = {
  rule: 'porch/plate-height',
  message: 'The plate height of a porch roof must stay between 0 and 20 m',
  detail: null,
}

describe('a porch the Porch tool places when a rule refuses the command', () => {
  it('selects nothing and shows the sentence of the rule instead of "Porch placed"', async () => {
    const { session, pressAt, porches, selection } = mountPorchTool()
    vi.spyOn(session, 'dispatch').mockReturnValue(rejectedOutcome(REFUSAL))
    await armPorchTool()

    pressAt(WEST_ON_FACE)
    pressAt(EAST_OUT)

    expect(porches()).toHaveLength(0)
    expect(selection.getSelectedIds().size).toBe(0)
    expect(planNotice()).toBe(REFUSAL.message)
    expect(liveRegionText()).toBe(REFUSAL.message)
  })
})
