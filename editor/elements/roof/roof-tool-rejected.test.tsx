import { act } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Rejection } from '../../../core'
import { rejectedOutcome } from '../../plan/rejected-outcome-test-support'
import { liveRegionText } from './roof-tool-plan-test-support'
import { armRoofTool, coverStory, mountRoofTool, planNotice } from './roof-tool-test-support'

const FIRST = { x: 2000, y: 1500 }
const SECOND = { x: 5000, y: 4000 }

const REFUSAL: Rejection<'roof/plate-height'> = {
  rule: 'roof/plate-height',
  message: 'The plate height of a roof must stay between 0 and 20 m',
  detail: null,
}

async function mountRefusedArmed() {
  const mounted = mountRoofTool()
  vi.spyOn(mounted.session, 'dispatch').mockReturnValue(rejectedOutcome(REFUSAL))
  await armRoofTool()
  act(() => (document.activeElement as HTMLElement).blur())
  return mounted
}

describe('a roof the Roof tool places when a rule refuses the command', () => {
  it('selects nothing and shows the sentence of the rule instead of "Roof placed"', async () => {
    const { pressAt, roofs, selection } = await mountRefusedArmed()

    pressAt(FIRST)
    pressAt(SECOND)

    expect(roofs()).toHaveLength(0)
    expect(selection.getSelectedIds().size).toBe(0)
    expect(planNotice()).toBe(REFUSAL.message)
    expect(liveRegionText()).toBe(REFUSAL.message)
  })
})

describe('"Cover this story" when a rule refuses the command', () => {
  it('selects nothing and shows the sentence of the rule instead of "Story covered"', async () => {
    const { roofs, selection } = await mountRefusedArmed()

    await coverStory()

    expect(roofs()).toHaveLength(0)
    expect(selection.getSelectedIds().size).toBe(0)
    expect(planNotice()).toBe(REFUSAL.message)
    expect(liveRegionText()).toBe(REFUSAL.message)
  })
})
