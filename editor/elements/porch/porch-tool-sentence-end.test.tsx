import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { inMillimeters, liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import {
  armPorchTool,
  EAST_OUT,
  mountPorchTool,
  setPorchCornersFromTheFace,
  WEST_ON_FACE,
} from './porch-tool-test-support'

const NO_FIT = 'No porch fits that rectangle'
const WALL_SELECTED = 'Selected Wall 1, 8.00 m'

// Far from every wall face, so a corner pressed here stays where it is pressed.
const OPEN_FIRST: Point = { x: 2000, y: -4000 }
const OPEN_NEAR_FIRST: Point = { x: 2500, y: -4500 }

async function mountArmed() {
  const mounted = mountPorchTool()
  await armPorchTool()
  return mounted
}

async function pressEnterOnTheWallProxy(): Promise<void> {
  screen.getByRole('option', { name: /^Wall 1/ }).focus()
  await userEvent.keyboard('{Enter}')
}

describe('a refusal notice of the Porch tool', () => {
  it('stays when Enter on a wall changes the selection', async () => {
    const { pressAt } = await mountArmed()
    pressAt(OPEN_FIRST)
    pressAt(OPEN_FIRST)
    expect(liveRegionText()).toBe(NO_FIT)

    await pressEnterOnTheWallProxy()

    expect(liveRegionText()).toBe(NO_FIT)
    expect(planNotice()).toBe(NO_FIT)
  })
})

describe('"Porch placed" once the selection changed after it', () => {
  it('does not come back when undo and redo bring the porch selection back', async () => {
    const { session } = await mountArmed()
    await setPorchCornersFromTheFace()
    expect(liveRegionText()).toBe('Porch placed')

    act(() => session.undo())
    expect(liveRegionText()).toBe('Selection cleared')
    act(() => session.redo())

    expect(liveRegionText()).not.toBe('Porch placed')
    expect(liveRegionText()).toMatch(/^Selected Porch 1/)
  })
})

describe('a first corner of the Porch tool whose sentence ended with a selection change', () => {
  it('keeps its outline following the pointer, and the next press places the porch', async () => {
    const { pressAt, moveTo, outlineCorners, porches } = await mountArmed()
    pressAt(WEST_ON_FACE)
    moveTo(OPEN_NEAR_FIRST)
    const outlineBefore = inMillimeters(outlineCorners() ?? [])
    expect(outlineBefore).not.toEqual([])

    await pressEnterOnTheWallProxy()

    expect(liveRegionText()).toBe(WALL_SELECTED)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(outlineBefore)
    pressAt(EAST_OUT)
    expect(porches()).toHaveLength(1)
  })
})
