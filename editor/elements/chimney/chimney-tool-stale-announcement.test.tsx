import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { press } from '../roof/roof-tool-plan-test-support'
import { liveRegionText, mountArmed } from './chimney-tool-test-support'

const FIRST: Point = { x: 2000, y: 3000 }

const WALL_SELECTED = 'Selected Wall 1, 8.00 m'

/** Arrow keys that move the candidate from the origin to `point`, whole steps each. */
async function nudgeCandidateTo(point: Point): Promise<void> {
  await press(point.x < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(point.x) / CANDIDATE_STEP_MM)
  await press(point.y < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(point.y) / CANDIDATE_STEP_MM)
}

async function placeStackFromTheKeyboard(): Promise<void> {
  await nudgeCandidateTo(FIRST)
  await press('Enter')
}

async function pressEnterOnTheWallProxy(): Promise<void> {
  screen.getByRole('option', { name: /^Wall 1/ }).focus()
  await userEvent.keyboard('{Enter}')
}

describe('"Chimney placed" with the Chimney tool', () => {
  it('is replaced by the selection text when the stack is undone, with no pointer move', async () => {
    const { session, chimneys } = await mountArmed()
    await placeStackFromTheKeyboard()
    expect(liveRegionText()).toBe('Chimney placed')

    act(() => session.undo())

    expect(chimneys()).toEqual([])
    expect(liveRegionText()).toBe('Selection cleared')
  })

  it('is replaced by the selection text when Enter selects a wall, with no pointer move', async () => {
    await mountArmed()
    await placeStackFromTheKeyboard()
    expect(liveRegionText()).toBe('Chimney placed')

    await pressEnterOnTheWallProxy()

    expect(liveRegionText()).toBe(WALL_SELECTED)
  })
})
