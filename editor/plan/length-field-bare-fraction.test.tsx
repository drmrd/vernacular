import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_IMPERIAL_PREFERENCES, type AssumedUnit, type UnitSystem } from '../../core'
import {
  elapse,
  fieldOwner,
  installFakeClock,
  renderOwnedField,
  typingUser,
} from './live-field-test-support'
import { LengthField } from './length-field'
import { LIVE_ENTRY_PAUSE_MS } from './use-live-entry'

installFakeClock()

const STORED_MM = 900
const START_UNITS: Record<UnitSystem, AssumedUnit> = { metric: 'mm', imperial: 'in' }
const FOUR_INCHES = expect.closeTo(101.6, 6)
const FOUR_AND_A_HALF_INCHES = expect.closeTo(114.3, 6)

/** An imperial length field set to inches, live unless told. */
function renderInchField({ live = true } = {}) {
  const owner = fieldOwner(STORED_MM)
  renderOwnedField(owner, (valueMm) => (
    <LengthField
      inputId="cladding-size"
      label="Exposure"
      valueMm={valueMm}
      preferences={DEFAULT_IMPERIAL_PREFERENCES}
      startUnits={START_UNITS}
      onCommitMm={owner.send}
      {...(live && { liveEdit: owner.liveEdit })}
    />
  ))
  const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Exposure' })
  const user = typingUser()
  const retype = async (text: string) => {
    await user.clear(input)
    await user.type(input, text)
  }
  const pause = () => elapse(LIVE_ENTRY_PAUSE_MS)
  const sent = () => owner.send.mock.calls.map(([mm]) => mm)
  return { ...owner, input, user, retype, pause, sent }
}

function expectNoError(input: HTMLElement) {
  expect(input).not.toHaveAttribute('aria-invalid')
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
}

describe('a live length field set to inches, given a fraction with no unit', () => {
  it.each([
    ['4 1/2', 114.3],
    ['4-1/2', 114.3],
    ['1/2', 12.7],
  ])('applies "%s" once, after the pause, as %d mm', async (text, millimeters) => {
    const field = renderInchField()

    await field.retype(text)
    field.pause()

    expect(field.sent()).toEqual([expect.closeTo(millimeters, 6)])
  })

  it('takes a fraction added after a pause, with no error, and commits once', async () => {
    const field = renderInchField()
    await field.retype('4')
    field.pause()

    await field.user.keyboard(' 1/2')
    field.pause()

    expect(field.sent()).toEqual([FOUR_INCHES, FOUR_AND_A_HALF_INCHES])
    expectNoError(field.input)
    await field.user.tab()
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
  })

  it('applies a fraction added after a pause when Tab leaves before the next pause', async () => {
    const field = renderInchField()
    await field.retype('4')
    field.pause()

    await field.user.keyboard(' 1/2')
    await field.user.tab()

    expect(field.sent()).toEqual([FOUR_INCHES, FOUR_AND_A_HALF_INCHES])
    expectNoError(field.input)
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
  })
})

describe('a fraction with no unit in a live length field, before the end of its edit', () => {
  it('says nothing about a fraction that is still being typed', async () => {
    const field = renderInchField()
    await field.retype('4')
    field.pause()

    await field.user.keyboard(' 1/')
    field.pause()

    expect(field.sent()).toEqual([FOUR_INCHES])
    expectNoError(field.input)
    await field.user.keyboard('2{Enter}')
    expect(field.sent()).toEqual([FOUR_INCHES, FOUR_AND_A_HALF_INCHES])
    expect(field.input).toHaveValue('4.5')
  })

  it('gives back the value from before the edit on Escape', async () => {
    const field = renderInchField()
    await field.retype('4 1/2')
    field.pause()
    expect(field.current()).toEqual(FOUR_AND_A_HALF_INCHES)

    await field.user.keyboard('{Escape}')

    expect(field.current()).toBe(STORED_MM)
  })
})

describe('a length field with no live edit, given a fraction with no unit', () => {
  it('commits it once on Enter when it is set to inches', async () => {
    const field = renderInchField({ live: false })

    await field.retype('4 1/2{Enter}')

    expect(field.sent()).toEqual([FOUR_AND_A_HALF_INCHES])
  })

  it('refuses it when it is set to feet', async () => {
    const field = renderInchField({ live: false })
    const picker = screen.getByRole('group', { name: 'Exposure unit' })
    await field.user.click(within(picker).getByRole('button', { name: 'ft' }))

    await field.retype('4 1/2{Enter}')

    expect(field.send).not.toHaveBeenCalled()
    expect(field.input).toHaveAttribute('aria-invalid', 'true')
  })
})
