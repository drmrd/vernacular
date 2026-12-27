import { describe, expect, it } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  assignSurfaceTreatment,
  surfaceKey,
  type UnitPreferences,
} from '../../core'
import { textField, typeAndPause } from '../elements/live-inspector-test-support'
import { installFakeClock, typingUser } from '../plan/live-field-test-support'
import { DISTINCT_COLORS, LEFT, OTHER, claddingOf } from './cladding-values-fixtures-test-support'
import { renderCladdingValues } from './cladding-values-test-support'

installFakeClock()

const COLORS = [DISTINCT_COLORS[0]!.color, DISTINCT_COLORS[1]!.color]
const STONE = claddingOf('coursed-stone', undefined, COLORS)

function renderSize(treatment = STONE, preferences: UnitPreferences = DEFAULT_METRIC_PREFERENCES) {
  return renderCladdingValues({ paint: { [surfaceKey(LEFT)]: treatment }, preferences })
}

function pressedUnits(label: string) {
  const picker = screen.getByRole('group', { name: `${label} unit` })
  return within(picker)
    .getAllByRole('button', { pressed: true })
    .map((button) => button.textContent)
}

async function leaveField(): Promise<void> {
  await typingUser().click(screen.getByRole('button', { name: 'Elsewhere' }))
}

describe('the size field of a cladding', () => {
  it.each([
    ['coursed-stone', 'Course height'],
    ['clapboard', 'Exposure'],
    ['shingle-siding', 'Exposure'],
    ['board-and-batten', 'Board spacing'],
  ])('of %s is labeled "%s"', (patternId, label) => {
    renderSize(claddingOf(patternId))

    expect(screen.getByRole('textbox', { name: label })).toBeInTheDocument()
  })

  it.each([
    ['coursed-stone', 'Course height', '13.78'],
    ['clapboard', 'Exposure', '4.49'],
  ])('of %s starts in inches in an imperial project', (patternId, label, text) => {
    renderSize(claddingOf(patternId), DEFAULT_IMPERIAL_PREFERENCES)

    expect(textField(label)).toHaveValue(text)
    expect(pressedUnits(label)).toEqual(['in'])
  })

  it.each([
    ['coursed-stone', 'Course height', '350'],
    ['clapboard', 'Exposure', '114'],
  ])('of %s starts in millimeters in a metric project', (patternId, label, text) => {
    renderSize(claddingOf(patternId))

    expect(textField(label)).toHaveValue(text)
    expect(pressedUnits(label)).toEqual(['mm'])
  })

  it('shows the size that the finish stores, not the size of the entry', () => {
    renderSize(claddingOf('coursed-stone', 420))

    expect(textField('Course height')).toHaveValue('420')
  })

  it.each([
    ['a metric', DEFAULT_METRIC_PREFERENCES],
    ['an imperial', DEFAULT_IMPERIAL_PREFERENCES],
  ])('stores nothing when it is left unchanged in %s project', async (_, preferences) => {
    const { session, dispatch, stored } = renderSize(STONE, preferences)

    await typingUser().click(textField('Course height'))
    await leaveField()

    expect(dispatch).not.toHaveBeenCalled()
    expect(session.canUndo()).toBe(false)
    expect(stored()).toStrictEqual(STONE)
  })
})

describe('a size typed for a cladding', () => {
  it('is stored after the pause and changes the unit size alone', async () => {
    const { stored } = renderSize()

    await typeAndPause(textField('Course height'), '400')

    expect(stored()).toStrictEqual(claddingOf('coursed-stone', 400, COLORS))
  })

  it('goes back to the old size with one undo', async () => {
    const { session, stored } = renderSize()
    await typeAndPause(textField('Course height'), '400')
    await leaveField()
    expect(stored()).toStrictEqual(claddingOf('coursed-stone', 400, COLORS))

    act(() => {
      session.undo()
    })

    expect(stored()).toStrictEqual(STONE)
    expect(session.canUndo()).toBe(false)
  })

  it('is read in inches when a fraction has no unit, and one undo takes it back', async () => {
    const before = claddingOf('clapboard')
    const { session, stored } = renderSize(before, DEFAULT_IMPERIAL_PREFERENCES)

    await typeAndPause(textField('Exposure'), '4 1/2')
    await leaveField()

    expect(stored()).toStrictEqual({ ...before, scale: expect.closeTo(114.3, 6) })
    act(() => {
      session.undo()
    })
    expect(stored()).toStrictEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('that was refused does not stay in the field of another surface', async () => {
    const paint = { [surfaceKey(LEFT)]: STONE, [surfaceKey(OTHER)]: STONE }
    const { show } = renderCladdingValues({ paint })
    await typeAndPause(textField('Course height'), '0')
    await leaveField()
    expect(textField('Course height')).toHaveAttribute('aria-invalid', 'true')

    show(OTHER)

    expect(textField('Course height')).toHaveValue('350')
    expect(textField('Course height')).not.toHaveAttribute('aria-invalid')
  })

  it('that was refused does not stay when another cladding with the same size is picked', async () => {
    const paint = { [surfaceKey(LEFT)]: claddingOf('clapboard', 140) }
    const { session } = renderCladdingValues({ paint })
    await typeAndPause(textField('Exposure'), '0')
    await leaveField()
    expect(textField('Exposure')).toHaveAttribute('aria-invalid', 'true')

    act(() => {
      session.dispatch(assignSurfaceTreatment(LEFT, claddingOf('shingle-siding', 140)))
    })

    expect(textField('Exposure')).toHaveValue('140')
    expect(textField('Exposure')).not.toHaveAttribute('aria-invalid')
  })
})
