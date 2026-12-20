import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import {
  liveRegionText,
  nudgeCandidateBy,
  press,
  pressEnterOnTheWallProxy,
  WALL_SELECTED,
} from './roof-tool-plan-test-support'
import { armRoofTool, mountRoofTool } from './roof-tool-test-support'

const FIRST: Point = { x: 2000, y: 1500 }
const SECOND: Point = { x: 5000, y: 4000 }

async function mountArmed() {
  const mounted = mountRoofTool()
  await armRoofTool()
  // The clicked chip keeps focus, and a focused chip owns the arrow keys it roves with.
  act(() => (document.activeElement as HTMLElement).blur())
  return mounted
}

async function placeRoofFromTheKeyboard(): Promise<void> {
  await nudgeCandidateBy(FIRST.x, FIRST.y)
  await press('Enter')
  await nudgeCandidateBy(SECOND.x - FIRST.x, SECOND.y - FIRST.y)
  await press('Enter')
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
    await nudgeCandidateBy(FIRST.x, FIRST.y)
    await press('Enter')
    expect(liveRegionText()).toBe('Roof corner set')

    await pressEnterOnTheWallProxy()

    expect(liveRegionText()).toBe(WALL_SELECTED)
  })
})
