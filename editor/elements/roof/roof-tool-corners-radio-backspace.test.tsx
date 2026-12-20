import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  OPEN_FIRST,
  OPEN_SECOND,
  OPEN_THIRD,
  focusCornersRadio,
  mountInCorners,
  press,
  setCornersAt,
} from './roof-tool-corners-test-support'

describe('Backspace on the focused Corners radio after a roof is placed', () => {
  it('keeps the placed roof, which stays selected, and dispatches nothing more', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])
    await press('Enter')
    expect(mounted.roofs()).toHaveLength(1)
    focusCornersRadio()

    await userEvent.keyboard('{Backspace}')

    expect(mounted.roofs()).toHaveLength(1)
    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
  })
})
