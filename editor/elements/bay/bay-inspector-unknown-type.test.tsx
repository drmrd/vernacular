import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sideAngles, type Bay } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { SAMPLE_WINDOW } from '../../../core/bay/bay-test-support'
import { enter, lockButton, renderBayInspector, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

const UNKNOWN_TYPE = 'type-from-another-plugin'

/** The sample bay with a type that is not registered and no default window of its own. */
function unknownBay(overrides: Partial<Bay> = {}): Bay {
  const { glazing, ...bay } = southBay({ type: UNKNOWN_TYPE, ...overrides })
  void glazing
  return bay
}

function unknownBayWithNoSideAngle(): Bay {
  const { sideAngle, ...bay } = unknownBay()
  void sideAngle
  return bay
}

function typeOptions(): (string | null)[] {
  return within(screen.getByLabelText('Type'))
    .getAllByRole('option')
    .map((option) => option.textContent)
}

describe('the inspector of a bay of a type that the registry does not hold', () => {
  it('names the stored type after the registered ones and shows the depth and the width', () => {
    renderBayInspector(unknownBay())

    expect(screen.getByLabelText('Type')).toHaveValue(UNKNOWN_TYPE)
    expect(typeOptions()).toEqual([
      'Canted bay',
      'Box bay',
      'Bow window',
      `Unknown (${UNKNOWN_TYPE})`,
    ])
    expect(screen.getByLabelText('Depth')).toBeInTheDocument()
    expect(screen.getByLabelText('Width')).toBeInTheDocument()
  })

  it('shows a side with no stored angle as square to the wall', () => {
    renderBayInspector(unknownBayWithNoSideAngle())

    expect(screen.getByLabelText('Left side angle')).toHaveValue('90')
    expect(screen.getByLabelText('Right side angle')).toHaveValue('90')
    const values = screen.getAllByRole<HTMLInputElement>('textbox').map((field) => field.value)
    expect(values.filter((value) => value.includes('NaN'))).toEqual([])
  })

  it('stores an angle typed for a side that had none', async () => {
    const { session } = renderBayInspector(unknownBayWithNoSideAngle())

    await enter('Left side angle', '45')

    expect(screen.getByLabelText('Left side angle')).toHaveValue('45')
    // The bay is on the negative side of its wall, so its left side is at the end of the wall.
    expect(sideAngles(storedBay(session) as Bay)?.end).toBe(45)
  })

  it('keeps the other side square when an angle is typed with the lock released', async () => {
    const { session } = renderBayInspector(unknownBayWithNoSideAngle())
    await userEvent.setup().click(lockButton())
    expect(lockButton()).toHaveAttribute('aria-pressed', 'false')

    await enter('Left side angle', '45')

    expect(screen.getByLabelText('Left side angle')).toHaveValue('45')
    expect(screen.getByLabelText('Right side angle')).toHaveValue('90')
    expect(sideAngles(storedBay(session) as Bay)).toEqual({ start: 90, end: 45 })
  })

  it('turns both sides when an angle is typed with the sides locked', async () => {
    const { session } = renderBayInspector(unknownBayWithNoSideAngle())

    await enter('Left side angle', '45')

    expect(screen.getByLabelText('Right side angle')).toHaveValue('45')
    expect(sideAngles(storedBay(session) as Bay)).toEqual({ start: 45, end: 45 })
  })

  it('stores a registered type chosen in the select as one undo step', async () => {
    const before = unknownBay()
    const { session } = renderBayInspector(before)

    await userEvent.setup().selectOptions(screen.getByLabelText('Type'), 'Bow window')

    expect(storedBay(session)?.type).toBe('bow-window')
    expect(typeOptions()).toEqual(['Canted bay', 'Box bay', 'Bow window'])
    act(() => session.undo())
    expect(storedBay(session)).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('gives a blank facet the default window of a canted bay', async () => {
    const { session } = renderBayInspector(unknownBay({ facets: [{}, {}, {}] }))
    const user = userEvent.setup()
    await user.selectOptions(screen.getByLabelText('Facet'), 'Front')

    await user.click(screen.getByLabelText('Window'))

    expect(storedBay(session)?.facets).toEqual([{}, { window: SAMPLE_WINDOW }, {}])
  })
})
