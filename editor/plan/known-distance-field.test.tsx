import { useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UnitSystem } from '../../core'
import { NO_KNOWN_DISTANCE, readKnownDistance, type KnownDistance } from './known-distance'
import { KnownDistanceField } from './known-distance-field'

const HINT = 'Set a known distance to scale the image'
const LIMIT_SENTENCE = 'Known distance must be a positive length up to 100 m'
const UNREADABLE_SENTENCE = 'Enter a number, or a length such as 2.4 m or 8 ft 6 in.'

afterEach(cleanup)

/** The field as its owner holds it: the value that it sends comes back to it. */
function renderField(units: UnitSystem = 'metric', first: KnownDistance = NO_KNOWN_DISTANCE) {
  let held = first
  function Owner({ system }: { system: UnitSystem }): ReactElement {
    const [value, setValue] = useState(first)
    held = value
    return (
      <>
        <KnownDistanceField inputId="known" value={value} units={system} onChange={setValue} />
        <input aria-label="Other field" />
      </>
    )
  }
  const { rerender } = render(<Owner system={units} />)
  const user = userEvent.setup()
  const input = screen.getByRole('textbox', { name: 'Known distance' })
  const picker = screen.getByRole('group', { name: 'Known distance unit' })
  return {
    user,
    input,
    unitButton: (name: string) => within(picker).getByRole('button', { name }),
    unitNames: () =>
      within(picker)
        .getAllByRole('button')
        .map((button) => button.textContent),
    changeProjectUnits: (next: UnitSystem) => rerender(<Owner system={next} />),
    held: () => held,
  }
}

describe('KnownDistanceField unit picker', () => {
  it.each([
    { system: 'metric', units: ['m', 'cm', 'mm'], picked: 'm' },
    { system: 'imperial', units: ['ft', 'in'], picked: 'ft' },
  ] as const)('offers the $system units with $picked picked', ({ system, units, picked }) => {
    const { unitNames, unitButton } = renderField(system)

    expect(unitNames()).toEqual(units)
    expect(unitButton(picked)).toHaveAttribute('aria-pressed', 'true')
  })

  it('writes the typed length in a picked unit, and leaves the focus in the field', async () => {
    const { user, input, unitButton } = renderField()

    await user.type(input, '2.5')
    await user.click(unitButton('cm'))

    expect(input).toHaveValue('250')
    expect(input).toHaveFocus()
    expect(unitButton('cm')).toHaveAttribute('aria-pressed', 'true')
  })

  it('drops the exact length of a rounded text when the text is typed again', async () => {
    const { user, input, held } = renderField('imperial', {
      text: '0.672',
      pickedUnit: 'ft',
      exactMm: 204.7875,
    })

    await user.clear(input)
    await user.type(input, '0.7')

    expect(readKnownDistance(held(), 'imperial')).toEqual({
      status: 'read',
      mm: expect.closeTo(213.36, 9),
    })
  })

  it('shows the default unit of new project units, and reads the number in it', async () => {
    const { user, input, unitButton, changeProjectUnits, held } = renderField()
    await user.type(input, '10')

    changeProjectUnits('imperial')

    expect(input).toHaveValue('10')
    expect(unitButton('ft')).toHaveAttribute('aria-pressed', 'true')
    expect(readKnownDistance(held(), 'imperial')).toEqual({
      status: 'read',
      mm: expect.closeTo(3048, 9),
    })
  })
})

const ENDINGS = [
  { ending: 'Enter', keys: '{Enter}' },
  { ending: 'leaving the field', keys: '{Tab}' },
]

describe('KnownDistanceField with an entry that cannot scale an image', () => {
  it('says nothing while the user types', async () => {
    const { user, input } = renderField()

    await user.type(input, '150 m')

    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).toHaveAccessibleDescription(HINT)
    expect(screen.queryByText(LIMIT_SENTENCE)).toBeNull()
  })

  it('says nothing on an Enter that belongs to a text composition', async () => {
    const { user, input } = renderField()
    await user.type(input, 'abc')

    // user-event does not model a composition, so its Enter is sent as a raw keydown.
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })

    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).toHaveAccessibleDescription(HINT)
  })

  it.each(ENDINGS)('shows the limit under the field on $ending', async ({ keys }) => {
    const { user, input } = renderField()

    await user.type(input, `150 m${keys}`)

    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription(LIMIT_SENTENCE)
    expect(screen.queryByText(HINT)).toBeNull()
    expect(input).toHaveValue('150 m')
  })

  it.each(ENDINGS)('shows the accepted forms on $ending with no length', async ({ keys }) => {
    const { user, input } = renderField()

    await user.type(input, `abc${keys}`)

    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription(UNREADABLE_SENTENCE)
  })

  it('gives the hint back when the text changes', async () => {
    const { user, input } = renderField()
    await user.type(input, 'abc{Enter}')

    await user.type(input, 'd')

    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).toHaveAccessibleDescription(HINT)
    expect(screen.queryByText(UNREADABLE_SENTENCE)).toBeNull()
  })

  it.each(['', '3'])('marks nothing when the field is left with "%s"', async (text) => {
    const { user, input } = renderField()

    await user.click(input)
    if (text !== '') await user.keyboard(text)
    await user.tab()

    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).toHaveAccessibleDescription(HINT)
  })
})
