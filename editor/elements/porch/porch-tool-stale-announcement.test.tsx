import { act } from '@testing-library/react'
import type { Point } from '../../../core'
import { describe, expect, it } from 'vitest'
import {
  liveRegionText,
  nudgeCandidateBy,
  pressEnterOnTheWallProxy,
  WALL_SELECTED,
} from '../roof/roof-tool-plan-test-support'
import {
  armPorchTool,
  mountPorchTool,
  setFirstCornerOnTheFace,
  setPorchCornersFromTheFace,
  WEST_ON_FACE,
} from './porch-tool-test-support'

// Far from every wall face, so the candidate stays where it is nudged.
const OPEN_FIRST: Point = { x: 2000, y: -4000 }

async function mountArmed() {
  const mounted = mountPorchTool()
  await armPorchTool()
  return mounted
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

describe('the candidate position of the Porch tool', () => {
  it('is replaced by the selection text when Enter selects a wall', async () => {
    await mountArmed()
    await nudgeCandidateBy(OPEN_FIRST.x, OPEN_FIRST.y)
    expect(liveRegionText()).toBe(`Candidate at ${OPEN_FIRST.x}, ${OPEN_FIRST.y}`)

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
