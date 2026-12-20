import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  OPEN_FIRST,
  OPEN_SECOND,
  focusCornersRadio,
  inOrder,
  mountInCorners,
  setCornersAt,
} from './roof-tool-corners-test-support'
import { focusUnrelatedCheckbox } from '../../plan/unrelated-checkbox-test-support'
import { liveRegionText } from './roof-tool-plan-test-support'

function toolIsChecked(name: 'Roof' | 'Select'): boolean {
  return screen.getByRole('radio', { name }).getAttribute('aria-checked') === 'true'
}

describe('Enter and Backspace with the Roof tool in Corners while a checkbox outside the options holds focus', () => {
  it.each(['Enter', 'Backspace'])(
    'leave the corners and the roofs as they were on %s',
    async (key) => {
      const mounted = await mountInCorners()
      await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])
      const sentence = liveRegionText()
      const outline = mounted.outlineCorners()
      focusUnrelatedCheckbox()

      await userEvent.keyboard(`{${key}}`)

      expect(liveRegionText()).toBe(sentence)
      expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(inOrder(outline ?? []))
      expect(mounted.roofs()).toEqual([])
      expect(mounted.dispatched()).toEqual([])
    },
  )
})

describe('Escape with the Roof tool in Corners and no corner set', () => {
  it('returns to Select from the focused Corners radio', async () => {
    await mountInCorners()
    focusCornersRadio()

    await userEvent.keyboard('{Escape}')

    await waitFor(() => expect(toolIsChecked('Select')).toBe(true))
  })

  it('returns to Select from a checkbox outside the options', async () => {
    await mountInCorners()
    focusUnrelatedCheckbox()

    await userEvent.keyboard('{Escape}')

    await waitFor(() => expect(toolIsChecked('Select')).toBe(true))
  })
})
