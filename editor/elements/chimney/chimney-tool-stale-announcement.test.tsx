import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import {
  nudgeCandidateBy,
  press,
  pressEnterOnTheWallProxy,
  WALL_SELECTED,
} from '../roof/roof-tool-plan-test-support'
import { liveRegionText, mountArmed } from './chimney-tool-test-support'

const FIRST: Point = { x: 2000, y: 3000 }

async function placeStackFromTheKeyboard(): Promise<void> {
  await nudgeCandidateBy(FIRST.x, FIRST.y)
  await press('Enter')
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
