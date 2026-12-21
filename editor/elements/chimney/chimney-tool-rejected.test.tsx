import { describe, expect, it, vi } from 'vitest'
import type { Point, Rejection } from '../../../core'
import { rejectedOutcome } from '../../plan/rejected-outcome-test-support'
import {
  liveRegionText,
  mountArmed,
  moveCandidateTo,
  planNotice,
  press,
} from './chimney-tool-test-support'

const REFUSAL: Rejection<'chimney/footprint-measure'> = {
  rule: 'chimney/footprint-measure',
  message: 'A chimney stack must be between 200 mm and 3 m on each side',
  detail: null,
}

const AT: Point = { x: 2000, y: 3000 }

describe('a stack the Chimney tool places when a rule refuses the command', () => {
  it('selects nothing and shows the sentence of the rule instead of "Chimney placed" after a press', async () => {
    const { session, pressAt, chimneys, selection } = await mountArmed()
    vi.spyOn(session, 'dispatch').mockReturnValue(rejectedOutcome(REFUSAL))

    pressAt(AT)

    expect(chimneys()).toHaveLength(0)
    expect(selection.getSelectedIds().size).toBe(0)
    expect(planNotice()).toBe(REFUSAL.message)
    expect(liveRegionText()).toBe(REFUSAL.message)
  })

  it('selects nothing and shows the sentence of the rule instead of "Chimney placed" after Enter', async () => {
    const { session, candidate, chimneys, selection } = await mountArmed()
    vi.spyOn(session, 'dispatch').mockReturnValue(rejectedOutcome(REFUSAL))
    await moveCandidateTo(candidate, AT)

    await press('Enter')

    expect(chimneys()).toHaveLength(0)
    expect(selection.getSelectedIds().size).toBe(0)
    expect(planNotice()).toBe(REFUSAL.message)
    expect(liveRegionText()).toBe(REFUSAL.message)
  })
})
