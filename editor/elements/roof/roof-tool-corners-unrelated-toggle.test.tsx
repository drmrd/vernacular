import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  CORNER_CLEARED,
  OPEN_FIRST,
  OPEN_SECOND,
  mountInCorners,
  setCornersAt,
} from './roof-tool-corners-test-support'
import { focusUnrelatedCheckbox } from '../../plan/unrelated-checkbox-test-support'
import { liveRegionText } from './roof-tool-plan-test-support'

describe('Escape with the Roof tool in Corners while a checkbox outside the tool options holds focus', () => {
  it('drops the corners and keeps the tool', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])
    focusUnrelatedCheckbox()

    await userEvent.keyboard('{Escape}')

    expect(liveRegionText()).toBe(CORNER_CLEARED)
    expect(mounted.outlineCorners()).toBeNull()
    expect(screen.getByRole('radio', { name: 'Roof' })).toBeChecked()
  })
})
