import { act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { focusUnrelatedCheckbox } from '../../plan/unrelated-checkbox-test-support'
import { mountArmed } from './chimney-tool-test-support'

const STEPS_RIGHT = 20
const STEPS_UP = 30

async function pressOnWindow(key: string, times: number): Promise<void> {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }
}

describe('Enter with the Chimney tool while a checkbox outside the options holds focus', () => {
  it('adds no stack and dispatches nothing', async () => {
    const mounted = await mountArmed()
    await pressOnWindow('ArrowRight', STEPS_RIGHT)
    await pressOnWindow('ArrowUp', STEPS_UP)
    expect(mounted.candidate()).toEqual({
      x: STEPS_RIGHT * CANDIDATE_STEP_MM,
      y: STEPS_UP * CANDIDATE_STEP_MM,
    })
    focusUnrelatedCheckbox()

    await userEvent.keyboard('{Enter}')

    expect(mounted.chimneys()).toEqual([])
    expect(mounted.dispatched()).toEqual([])
  })
})
