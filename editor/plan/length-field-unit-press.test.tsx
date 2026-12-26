import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  type DispatchOutcome,
  type UnitPreferences,
} from '../../core'
import { LengthField } from './length-field'
import { APPLIED_OUTCOME, rejectedOutcome } from './rejected-outcome-test-support'

const LABEL = 'Width'
const STORED_MM = 1524
const REFUSAL_SENTENCE = 'Width must be at least 100 mm.'
/** Eight and one sixteenth inches. */
const TYPED_INCHES_MM = 204.7875
const DIGITS = 9

interface Options {
  preferences?: UnitPreferences
  onCommitMm?: ((mm: number) => DispatchOutcome | void) | undefined
  onClear?: () => void
}

function renderField({ preferences = DEFAULT_METRIC_PREFERENCES, ...options }: Options = {}) {
  const onCommitMm = vi.fn(options.onCommitMm)
  const field = (valueMm: number) => (
    <>
      <LengthField
        inputId="opening-width"
        label={LABEL}
        valueMm={valueMm}
        preferences={preferences}
        onCommitMm={onCommitMm}
        onClear={options.onClear}
      />
      <input aria-label="Other field" />
    </>
  )
  const { rerender } = render(field(STORED_MM))
  const user = userEvent.setup()
  const input = screen.getByRole('textbox', { name: LABEL })
  const picker = screen.getByRole('group', { name: `${LABEL} unit` })
  const unitButton = (name: string) => within(picker).getByRole('button', { name })
  const retype = async (text: string) => {
    await user.clear(input)
    await user.type(input, text)
  }
  const press = (unit: string) => user.click(unitButton(unit))
  const sent = () => onCommitMm.mock.calls.map(([mm]) => mm)
  const changeStoredTo = (valueMm: number) => rerender(field(valueMm))
  return { user, input, picker, unitButton, retype, press, sent, changeStoredTo }
}

async function renderTypedInches(onCommitMm?: Options['onCommitMm']) {
  const field = renderField({ preferences: DEFAULT_IMPERIAL_PREFERENCES, onCommitMm })
  await field.press('in')
  await field.retype('8 1/16"')
  return field
}

afterEach(cleanup)

describe('LengthField with a typed length and a press on the unit buttons', () => {
  it('writes the length in the picked unit and stores it when the field is left', async () => {
    const { user, input, retype, press, sent } = renderField()

    await retype('2')
    await press('cm')
    expect(input).toHaveValue('200')
    expect(sent()).toEqual([])
    await user.tab()

    expect(sent()).toEqual([2000])
  })

  it('stores the length once at Enter after the unit is picked', async () => {
    const { user, retype, press, sent } = renderField()

    await retype('2')
    await press('cm')
    await user.keyboard('{Enter}')
    await user.tab()

    expect(sent()).toEqual([2000])
  })

  it('stores the typed length after the mouse is pressed beside the unit buttons', async () => {
    const { user, picker, retype, sent } = renderField()

    await retype('3.5')
    await user.pointer({ keys: '[MouseLeft]', target: picker })
    await user.tab()

    expect(sent()).toEqual([3500])
  })

  it('stores the typed length after a press on a unit button is let go outside it', async () => {
    const { user, unitButton, retype, sent } = renderField()

    await retype('3.5')
    await user.pointer([
      { keys: '[MouseLeft>]', target: unitButton('cm') },
      { target: screen.getByRole('textbox', { name: 'Other field' }) },
      { keys: '[/MouseLeft]' },
    ])
    expect(unitButton('m')).toHaveAttribute('aria-pressed', 'true')
    await user.tab()

    expect(sent()).toEqual([3500])
  })

  it('keeps an entry that waits when the stored length changes elsewhere', async () => {
    const { user, input, retype, press, sent, changeStoredTo } = renderField()

    await retype('2')
    await press('cm')
    changeStoredTo(900)

    expect(input).toHaveValue('200')
    await user.tab()

    expect(sent()).toEqual([2000])
  })

  it('sends nothing for a waiting entry once the stored length has become the typed one', async () => {
    const { user, input, retype, press, sent, changeStoredTo } = renderField()

    await retype('2')
    await press('cm')
    changeStoredTo(2000)
    await user.tab()

    expect(input).toHaveValue('200')
    expect(sent()).toEqual([])
  })
})

describe('LengthField with the exact length behind a rounded text', () => {
  it('stores the length as typed, not as the new unit rounds it', async () => {
    const { user, input, press, sent } = await renderTypedInches()

    await press('ft')
    expect(input).toHaveValue('0.672')
    await user.tab()

    expect(sent()).toEqual([expect.closeTo(TYPED_INCHES_MM, DIGITS)])
  })

  it('stores the length as typed after two unit changes', async () => {
    const { user, press, sent } = await renderTypedInches()

    await press('ft')
    await press('in')
    await user.tab()

    expect(sent()).toEqual([expect.closeTo(TYPED_INCHES_MM, DIGITS)])
  })

  it('stores a typed length that the new unit writes like the stored one', async () => {
    const { user, input, retype, press, sent } = renderField()

    await press('cm')
    await retype('152.44')
    await press('mm')
    expect(input).toHaveValue('1524')
    await user.tab()

    expect(sent()).toEqual([expect.closeTo(1524.4, DIGITS)])
  })

  it('stores the new text when it is typed over after the unit change', async () => {
    const { user, retype, press, sent } = await renderTypedInches()

    await press('ft')
    await retype('0.7')
    await user.tab()

    expect(sent()).toEqual([expect.closeTo(213.36, DIGITS)])
  })

  it('keeps the length as typed and the sentence of a refusal through a unit change', async () => {
    const refuse = () =>
      rejectedOutcome({
        rule: 'chimney/footprint-measure',
        message: REFUSAL_SENTENCE,
        detail: null,
      })
    const { user, input, press, sent } = await renderTypedInches(refuse)
    const typed = expect.closeTo(TYPED_INCHES_MM, DIGITS)

    await press('ft')
    await user.keyboard('{Enter}')
    expect(sent()).toEqual([typed])
    expect(input).toHaveAccessibleDescription(REFUSAL_SENTENCE)
    await press('in')
    expect(input).toHaveAccessibleDescription(REFUSAL_SENTENCE)
    await user.keyboard('{Enter}')

    expect(sent()).toEqual([typed, typed])
  })
})

describe('LengthField when a unit is picked over other entries', () => {
  it('gives back the stored length for a text that is no length', async () => {
    const { user, input, retype, press, sent } = renderField()

    await retype('abc')
    await press('cm')
    await user.tab()

    expect(input).toHaveValue('152.4')
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(sent()).toEqual([])
  })

  it('keeps a length that the owner refuses, with the sentence of the rule', async () => {
    const onCommitMm = (mm: number) =>
      mm < 0
        ? rejectedOutcome({
            rule: 'chimney/footprint-measure',
            message: REFUSAL_SENTENCE,
            detail: null,
          })
        : APPLIED_OUTCOME
    const { user, input, retype, press, sent } = renderField({ onCommitMm })

    await retype('-1')
    await press('cm')
    await user.tab()

    expect(sent()).toEqual([-1000])
    expect(input).toHaveValue('-100')
    expect(input).toHaveAccessibleDescription(REFUSAL_SENTENCE)
  })

  it('keeps an emptied field empty and clears the value once when it is left', async () => {
    const onClear = vi.fn()
    const { user, input, press, sent } = renderField({ onClear })

    await user.clear(input)
    await press('cm')
    expect(input).toHaveValue('')
    await user.tab()

    expect(onClear).toHaveBeenCalledTimes(1)
    expect(sent()).toEqual([])
  })

  it('sends nothing for a field that was not edited', async () => {
    const { user, input, press, sent } = renderField()

    await user.click(input)
    await press('cm')
    await user.tab()

    expect(input).toHaveValue('152.4')
    expect(sent()).toEqual([])
  })
})

describe('LengthField unit buttons and the focus', () => {
  it('leaves the focus in the field when a unit button is pressed', async () => {
    const { user, input, press } = renderField()

    await user.click(input)
    await press('cm')

    expect(input).toHaveFocus()
  })

  it('picks the unit when the focus is in another field', async () => {
    const { user, unitButton, press } = renderField()

    await user.click(screen.getByRole('textbox', { name: 'Other field' }))
    await press('cm')

    expect(unitButton('cm')).toHaveAttribute('aria-pressed', 'true')
    expect(unitButton('cm')).toHaveFocus()
  })

  it('picks the unit with Space on a focused unit button', async () => {
    const { user, input, unitButton } = renderField()

    unitButton('cm').focus()
    await user.keyboard(' ')

    expect(unitButton('cm')).toHaveAttribute('aria-pressed', 'true')
    expect(input).toHaveValue('152.4')
  })
})
