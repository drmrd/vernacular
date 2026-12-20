import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import {
  armPorchTool,
  mountPorchTool,
  setFirstCornerOnTheFace,
  setPorchCornersFromTheFace,
  WEST_ON_FACE,
} from './porch-tool-test-support'

const WALL_SELECTED = 'Selected Wall 1, 8.00 m'

async function mountArmed() {
  const mounted = mountPorchTool()
  await armPorchTool()
  return mounted
}

async function pressEnterOnTheWallProxy(): Promise<void> {
  screen.getByRole('option', { name: /^Wall 1/ }).focus()
  await userEvent.keyboard('{Enter}')
}

describe('"Porch placed" with the Porch tool', () => {
  it('is replaced by the selection text when the porch is undone, with no pointer move', async () => {
    const { session, porches } = await mountArmed()
    await setPorchCornersFromTheFace()
    expect(liveRegionText()).toBe('Porch placed')

    act(() => session.undo())

    expect(porches()).toEqual([])
    expect(liveRegionText()).toBe('Selection cleared')
  })

  it('is replaced by the selection text when Enter selects a wall, with no pointer move', async () => {
    await mountArmed()
    await setPorchCornersFromTheFace()
    expect(liveRegionText()).toBe('Porch placed')

    await pressEnterOnTheWallProxy()

    expect(liveRegionText()).toBe(WALL_SELECTED)
  })
})

describe('"Porch corner set" with the Porch tool', () => {
  it('is replaced by the selection text when Enter selects a wall after a press', async () => {
    const { pressAt } = await mountArmed()
    pressAt(WEST_ON_FACE)
    expect(liveRegionText()).toBe('Porch corner set on a wall face')

    await pressEnterOnTheWallProxy()

    expect(liveRegionText()).toBe(WALL_SELECTED)
  })

  it('is replaced by the selection text when Enter selects a wall after an Enter', async () => {
    await mountArmed()
    await setFirstCornerOnTheFace()
    expect(liveRegionText()).toBe('Porch corner set on a wall face')

    await pressEnterOnTheWallProxy()

    expect(liveRegionText()).toBe(WALL_SELECTED)
  })
})
