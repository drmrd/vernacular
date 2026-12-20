import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import {
  BY_ENTER,
  CORNER_TOOLS,
  RECTANGLE_TOOLS,
  ROOF_CORNERS,
  setCorners,
  withInputs,
} from './corner-tools-test-support'
import {
  axisRectangle,
  inMillimeters,
  liveRegionText,
  nudgeCandidateBy,
  press,
  pressEnterOnTheWallProxy,
} from './roof/roof-tool-plan-test-support'
import { armPorchTool, mountPorchTool } from './porch/porch-tool-test-support'
import { planNotice } from './roof/roof-tool-test-support'

// Open ground south of the invented house, where nothing snaps.
const FIRST: Point = { x: 1000, y: -3000 }
const OPPOSITE: Point = { x: 3000, y: -5000 }
const NEXT_FIRST: Point = { x: 5000, y: -7000 }
const NEXT_OPPOSITE: Point = { x: 8000, y: -9000 }

describe('the corner after a placement', () => {
  it.each(withInputs(RECTANGLE_TOOLS))(
    'set by $inputLabel with $label starts a new outline, which the next one closes',
    async ({ mount, placed, ...input }) => {
      const mounted = await mount()
      await setCorners(mounted, input, [FIRST, OPPOSITE])
      expect(liveRegionText()).toBe(placed)

      await setCorners(mounted, input, [NEXT_FIRST])

      expect(mounted.drawn()).toEqual([axisRectangle(FIRST, OPPOSITE)])
      await setCorners(mounted, input, [NEXT_OPPOSITE])
      expect(mounted.drawn()).toEqual([
        axisRectangle(FIRST, OPPOSITE),
        axisRectangle(NEXT_FIRST, NEXT_OPPOSITE),
      ])
    },
  )
})

describe('a held Enter', () => {
  it.each(CORNER_TOOLS)('sets one corner with $label', async ({ mount, cornerSet, outlineTo }) => {
    const mounted = await mount()
    await setCorners(mounted, BY_ENTER, [FIRST])

    await press('Enter', 3, { repeat: true })

    expect(liveRegionText()).toBe(cornerSet)
    expect(planNotice()).toBeNull()
    expect(mounted.dispatched()).toEqual([])
    await nudgeCandidateBy(2000, -2000)
    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(outlineTo(FIRST, OPPOSITE))
  })
})

describe('the selection when a first corner is set', () => {
  it.each(withInputs([ROOF_CORNERS]))(
    'is cleared by $inputLabel with $label',
    async ({ mount, ...input }) => {
      const mounted = await mount()
      await pressEnterOnTheWallProxy()
      expect(mounted.selection.getSelectedIds().size).toBe(1)

      await setCorners(mounted, input, [FIRST])

      expect(mounted.selection.getSelectedIds().size).toBe(0)
    },
  )

  it.each(withInputs(RECTANGLE_TOOLS))(
    'stays when set by $inputLabel with $label',
    async ({ mount, ...input }) => {
      const mounted = await mount()
      await pressEnterOnTheWallProxy()

      await setCorners(mounted, input, [FIRST])

      expect(mounted.selection.getSelectedIds().size).toBe(1)
    },
  )
})

describe('the Roof lines view toggle', () => {
  it('stays off when the Porch tool is armed, which turns on no roof lines', async () => {
    mountPorchTool()
    const toggle = screen.getByRole('button', { name: 'Roof lines' })
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')

    await armPorchTool()

    expect(toggle).toHaveAttribute('aria-pressed', 'false')
  })
})
