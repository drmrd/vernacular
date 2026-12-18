import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { liveRegionText } from './roof-tool-plan-test-support'
import { armRoofTool, mountRoofTool } from './roof-tool-test-support'

const CORNER_SET = 'Roof corner set'
const OPEN_FIRST: Point = { x: 2000, y: 1500 }

async function mountArmed(options?: Parameters<typeof mountRoofTool>[0]) {
  const mounted = mountRoofTool(options)
  await armRoofTool()
  // The clicked chip keeps focus, and a focused chip owns the arrow keys it roves with.
  act(() => (document.activeElement as HTMLElement).blur())
  return mounted
}

/** Dispatches a key press on the window and returns whether its default was left alone. */
async function press(key: string, times = 1): Promise<boolean> {
  let notPrevented = true
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      window.dispatchEvent(event)
      notPrevented = !event.defaultPrevented
    })
  }
  return notPrevented
}

async function moveCandidateToOpenFirst(): Promise<void> {
  await press('ArrowRight', OPEN_FIRST.x / CANDIDATE_STEP_MM)
  await press('ArrowUp', OPEN_FIRST.y / CANDIDATE_STEP_MM)
}

describe('Enter with the Roof tool and no active floor', () => {
  it('sets no corner, shows no outline, and adds no roof', async () => {
    const { outlineCorners, roofs, dispatched } = await mountArmed({ activeFloorId: null })
    await moveCandidateToOpenFirst()

    await press('Enter')

    expect(liveRegionText()).not.toContain(CORNER_SET)
    await press('ArrowRight')
    expect(outlineCorners()).toBeNull()
    await press('Enter')
    expect(roofs()).toEqual([])
    expect(dispatched()).toEqual([])
  })
})

describe('the default action of Enter with the Roof tool', () => {
  it('is prevented when Enter sets a corner', async () => {
    await mountArmed()
    await moveCandidateToOpenFirst()

    const left = await press('Enter')

    expect(left).toBe(false)
  })

  it('is prevented when a second Enter places the roof', async () => {
    const { roofs } = await mountArmed()
    await moveCandidateToOpenFirst()
    await press('Enter')
    await press('ArrowRight', 5)
    await press('ArrowUp', 4)

    const left = await press('Enter')

    expect(roofs()).toHaveLength(1)
    expect(left).toBe(false)
  })
})
