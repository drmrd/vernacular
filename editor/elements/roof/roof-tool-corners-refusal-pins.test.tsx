import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { UPPER_FLOOR_ID } from './roof-tool-test-support'
import {
  OPEN_FIRST,
  OPEN_SECOND,
  OPEN_THIRD,
  ROOF_PLACED,
  mountRefusedForTooFewCorners,
  press,
} from './roof-tool-corners-test-support'
import { inMillimeters, liveRegionText, roofCorners } from './roof-tool-plan-test-support'
import { planNotice } from './roof-tool-test-support'

describe('a refusal notice of the Roof tool in Corners', () => {
  it('lets a roof be placed on the corners left after Backspace and two more corners', async () => {
    const mounted = await mountRefusedForTooFewCorners()

    await press('Backspace')
    mounted.pressAt(OPEN_SECOND)
    mounted.pressAt(OPEN_THIRD)
    mounted.pressAt(OPEN_FIRST)

    expect(mounted.roofs().map(roofCorners)).toEqual([
      inMillimeters([OPEN_FIRST, OPEN_SECOND, OPEN_THIRD]),
    ])
    expect(liveRegionText()).toBe(ROOF_PLACED)
    expect(planNotice()).toBeNull()
  })

  it('goes when the active floor changes', async () => {
    const mounted = await mountRefusedForTooFewCorners({ upperFloor: true })

    mounted.changeActiveFloor(UPPER_FLOOR_ID)

    expect(planNotice()).toBeNull()
  })

  it('goes when the shape of the roof changes', async () => {
    await mountRefusedForTooFewCorners()
    const group = screen.getByRole('radiogroup', { name: 'Shape' })

    await userEvent.click(within(group).getByRole('radio', { name: 'Rectangle' }))

    expect(planNotice()).toBeNull()
  })
})
