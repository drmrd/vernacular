import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { liveRegionText, press } from './roof-tool-plan-test-support'
import { armRoofTool, mountRoofTool } from './roof-tool-test-support'

const FIRST: Point = { x: 2000, y: 1500 }
const SECOND: Point = { x: 5000, y: 4000 }

const WALL_SELECTED = 'Selected Wall 1, 8.00 m'

async function mountArmed() {
  const mounted = mountRoofTool()
  await armRoofTool()
  // The clicked chip keeps focus, and a focused chip owns the arrow keys it roves with.
  act(() => (document.activeElement as HTMLElement).blur())
  return mounted
}

/** Arrow keys that move the candidate from the origin to `point`, whole steps each. */
async function nudgeCandidateTo(point: Point): Promise<void> {
  await press(point.x < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(point.x) / CANDIDATE_STEP_MM)
  await press(point.y < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(point.y) / CANDIDATE_STEP_MM)
}

async function placeRoofFromTheKeyboard(): Promise<void> {
  await nudgeCandidateTo(FIRST)
  await press('Enter')
  await nudgeCandidateTo({ x: SECOND.x - FIRST.x, y: SECOND.y - FIRST.y })
  await press('Enter')
}

async function pressEnterOnTheWallProxy(): Promise<void> {
  screen.getByRole('option', { name: /^Wall 1/ }).focus()
  await userEvent.keyboard('{Enter}')
}

describe('"Roof placed" with the Roof tool', () => {
  it('is replaced by the selection text when the roof is undone, with no pointer move', async () => {
    const { session, roofs } = await mountArmed()
    await placeRoofFromTheKeyboard()
    expect(liveRegionText()).toBe('Roof placed')

    act(() => session.undo())

    expect(roofs()).toEqual([])
    expect(liveRegionText()).toBe('Selection cleared')
  })

  it('is replaced by the selection text when Enter selects a wall, with no pointer move', async () => {
    await mountArmed()
    await placeRoofFromTheKeyboard()
    expect(liveRegionText()).toBe('Roof placed')

    await pressEnterOnTheWallProxy()

    expect(liveRegionText()).toBe(WALL_SELECTED)
  })
})

describe('"Roof corner set" with the Roof tool', () => {
  it('is replaced by the selection text when Enter selects a wall after an Enter', async () => {
    await mountArmed()
    await nudgeCandidateTo(FIRST)
    await press('Enter')
    expect(liveRegionText()).toBe('Roof corner set')

    await pressEnterOnTheWallProxy()

    expect(liveRegionText()).toBe(WALL_SELECTED)
  })

  it('is not left standing when Enter selects a wall after a press', async () => {
    const { pressAt } = await mountArmed()
    pressAt(FIRST)

    await pressEnterOnTheWallProxy()

    expect(liveRegionText()).toBe(WALL_SELECTED)
  })
})
