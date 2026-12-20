import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  CORNER_CLEARED,
  CORNER_REMOVED,
  CORNER_SET,
  OPEN_FIRST,
  OPEN_SECOND,
  OPEN_THIRD,
  ROOF_PLACED,
  focusCornersRadio,
  mountInCorners,
  moveCandidateTo,
  setCornersAt,
} from './roof-tool-corners-test-support'
import { inMillimeters, liveRegionText, roofCorners } from './roof-tool-plan-test-support'

function shapeRadio(name: 'Rectangle' | 'Corners'): HTMLElement {
  return within(screen.getByRole('radiogroup', { name: 'Shape' })).getByRole('radio', { name })
}

describe('the keys of the Roof tool in Corners while the focus is on the Corners radio', () => {
  it('set a corner with Enter and close the outline with the next Enter', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])
    await moveCandidateTo(mounted, OPEN_THIRD)
    focusCornersRadio()

    await userEvent.keyboard('{Enter}')

    expect(liveRegionText()).toBe(CORNER_SET)
    expect(mounted.roofs()).toEqual([])
    await userEvent.keyboard('{Enter}')
    expect(mounted.roofs().map(roofCorners)).toEqual([
      inMillimeters([OPEN_FIRST, OPEN_SECOND, OPEN_THIRD]),
    ])
    expect(liveRegionText()).toBe(ROOF_PLACED)
  })

  it('drop the corners with Escape and keep the tool', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])
    focusCornersRadio()

    await userEvent.keyboard('{Escape}')

    expect(liveRegionText()).toBe(CORNER_CLEARED)
    expect(mounted.outlineCorners()).toBeNull()
    expect(screen.getByRole('radio', { name: 'Roof' })).toBeChecked()
  })

  it('remove the last corner with Backspace', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])
    const candidate = mounted.candidate()!
    focusCornersRadio()

    await userEvent.keyboard('{Backspace}')

    expect(liveRegionText()).toBe(CORNER_REMOVED)
    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([OPEN_FIRST, candidate]),
    )
  })

  it.each(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])(
    'leave %s to the radio group, which changes the mode and moves no candidate',
    async (arrow) => {
      const mounted = await mountInCorners()
      await moveCandidateTo(mounted, OPEN_FIRST)
      const candidate = mounted.candidate()
      focusCornersRadio()

      await userEvent.keyboard(`{${arrow}}`)

      expect(shapeRadio('Rectangle')).toBeChecked()
      expect(mounted.candidate()).toEqual(candidate)
      expect(liveRegionText()).not.toMatch(/^Candidate at/)
    },
  )
})

describe('the keys of the Roof tool in Corners typed in a number field', () => {
  it('move no candidate and change no corner', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])
    const candidate = mounted.candidate()
    const spoken = liveRegionText()
    const outline = mounted.outlineCorners()
    render(<input type="number" aria-label="Scratch amount" />)
    await userEvent.click(screen.getByRole('spinbutton', { name: 'Scratch amount' }))

    await userEvent.keyboard('{ArrowRight}{ArrowUp}{Enter}{Backspace}{Escape}')

    expect(mounted.candidate()).toEqual(candidate)
    expect(liveRegionText()).toBe(spoken)
    expect(mounted.outlineCorners()).toEqual(outline)
    expect(mounted.roofs()).toEqual([])
  })
})
