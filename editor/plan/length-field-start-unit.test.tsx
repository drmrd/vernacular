import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  type AssumedUnit,
  type UnitPreferences,
  type UnitSystem,
} from '../../core'
import { LengthField } from './length-field'

const LABEL = 'Exposure'
const FIVE_FEET_MM = 1524
const TWELVE_INCHES_MM = 304.8
const START_UNITS: Record<UnitSystem, AssumedUnit> = { metric: 'cm', imperial: 'in' }

afterEach(cleanup)

function renderField(preferences: UnitPreferences, startUnits?: Record<UnitSystem, AssumedUnit>) {
  const onCommitMm = vi.fn()
  const field = (shown: UnitPreferences) => (
    <LengthField
      inputId="cladding-size"
      label={LABEL}
      valueMm={FIVE_FEET_MM}
      preferences={shown}
      onCommitMm={onCommitMm}
      {...(startUnits && { startUnits })}
    />
  )
  const { rerender } = render(field(preferences))
  const changeUnitsTo = (next: UnitPreferences) => rerender(field(next))
  return { onCommitMm, changeUnitsTo }
}

function picker() {
  return within(screen.getByRole('group', { name: `${LABEL} unit` }))
}

function pressedUnits() {
  return picker()
    .getAllByRole('button', { pressed: true })
    .map((button) => button.textContent)
}

async function typeAndEnter(text: string): Promise<void> {
  const user = userEvent.setup()
  const input = screen.getByLabelText(LABEL)
  await user.clear(input)
  await user.type(input, `${text}{Enter}`)
}

async function pick(unit: string): Promise<void> {
  await userEvent.setup().click(picker().getByRole('button', { name: unit }))
}

const METRIC = { system: 'metric', preferences: DEFAULT_METRIC_PREFERENCES }
const IMPERIAL = { system: 'imperial', preferences: DEFAULT_IMPERIAL_PREFERENCES }

describe('LengthField with no start units', () => {
  it.each([
    { ...METRIC, unit: 'm', text: '1.524' },
    { ...IMPERIAL, unit: 'ft', text: '5' },
  ])('starts a $system field in $unit', ({ preferences, unit, text }) => {
    renderField(preferences)

    expect(pressedUnits()).toEqual([unit])
    expect(screen.getByLabelText(LABEL)).toHaveValue(text)
  })
})

describe('LengthField with start units', () => {
  it.each([
    { ...METRIC, unit: 'cm', text: '152.4' },
    { ...IMPERIAL, unit: 'in', text: '60' },
  ])('starts a $system field in $unit', ({ preferences, unit, text }) => {
    renderField(preferences, START_UNITS)

    expect(pressedUnits()).toEqual([unit])
    expect(screen.getByLabelText(LABEL)).toHaveValue(text)
  })

  it.each([
    { ...METRIC, mm: 120 },
    { ...IMPERIAL, mm: TWELVE_INCHES_MM },
  ])('reads a bare number of a $system field in the start unit', async ({ preferences, mm }) => {
    const { onCommitMm } = renderField(preferences, START_UNITS)

    await typeAndEnter('12')

    expect(onCommitMm.mock.calls).toEqual([[mm]])
  })

  it.each([
    { ...METRIC, texts: { m: '1.524', mm: '1524', cm: '152.4' } },
    { ...IMPERIAL, texts: { ft: '5', in: '60' } },
  ])('still lets the user pick each $system unit', async ({ preferences, texts }) => {
    renderField(preferences, START_UNITS)

    for (const [unit, text] of Object.entries(texts)) {
      await pick(unit)

      expect(pressedUnits()).toEqual([unit])
      expect(screen.getByLabelText(LABEL)).toHaveValue(text)
    }
  })

  it('takes the start unit of the new system after another unit was picked', async () => {
    const { onCommitMm, changeUnitsTo } = renderField(DEFAULT_METRIC_PREFERENCES, START_UNITS)
    await pick('mm')

    changeUnitsTo(DEFAULT_IMPERIAL_PREFERENCES)

    expect(pressedUnits()).toEqual(['in'])
    expect(screen.getByLabelText(LABEL)).toHaveValue('60')
    await typeAndEnter('12')
    expect(onCommitMm.mock.calls).toEqual([[TWELVE_INCHES_MM]])
  })

  it('returns to the start unit, not the picked one, after a round trip of the units', async () => {
    const { changeUnitsTo } = renderField(DEFAULT_METRIC_PREFERENCES, START_UNITS)
    await pick('mm')

    changeUnitsTo(DEFAULT_IMPERIAL_PREFERENCES)
    changeUnitsTo(DEFAULT_METRIC_PREFERENCES)

    expect(pressedUnits()).toEqual(['cm'])
    expect(screen.getByLabelText(LABEL)).toHaveValue('152.4')
  })
})
