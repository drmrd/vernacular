import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { UnitSystem } from '../../core'
import { fieldOwner, renderOwnedField } from '../plan/live-field-test-support'
import { pitchHint, pitchRangeMessage } from './pitch-entry'
import { PitchField } from './pitch-field'

afterEach(cleanup)

const QUARTER_PITCH = 0.25
const HALF_PITCH = 0.5
const THIRTY_FIVE_DEGREES = Math.tan((35 * Math.PI) / 180)

/** A pitch field on 3 in 12 unless told, which follows what it stores. */
function renderPitchField(units: UnitSystem, storedPitch = QUARTER_PITCH) {
  const owner = fieldOwner<number>(storedPitch)
  renderOwnedField(owner, (pitch) => (
    <PitchField
      inputId="roof-pitch-sample"
      label="Pitch"
      pitch={pitch}
      units={units}
      onCommitPitch={owner.send}
    />
  ))
  const input = screen.getByRole('textbox', { name: 'Pitch' })
  const user = userEvent.setup()
  const retype = async (text: string) => {
    await user.clear(input)
    await user.type(input, text)
  }
  const sent = () => owner.send.mock.calls.map(([pitch]) => pitch)
  return { ...owner, input, user, retype, sent }
}

describe('a pitch field and a pitch as it is written', () => {
  it.each([
    { units: 'imperial', text: '6/12', pitch: HALF_PITCH, shown: '6' },
    { units: 'metric', text: '35\u00b0', pitch: THIRTY_FIVE_DEGREES, shown: '35.0' },
  ] as const)(
    'stores $text in $units units and shows $shown',
    async ({ units, text, pitch, shown }) => {
      const field = renderPitchField(units)

      await field.retype(`${text}{Enter}`)

      expect(field.sent()).toHaveLength(1)
      expect(field.current()).toBeCloseTo(pitch, 10)
      expect(field.input).toHaveValue(shown)
    },
  )

  it('sends nothing for the stored pitch written as a ratio, and shows it as usual', async () => {
    const field = renderPitchField('imperial', HALF_PITCH)

    await field.retype('6/12{Enter}')

    expect(field.sent()).toEqual([])
    expect(field.input).toHaveValue('6')
  })
})

describe('a pitch field that cannot take what was typed', () => {
  it.each(['imperial', 'metric'] as const)(
    'says what to type for abc in %s units',
    async (units) => {
      const field = renderPitchField(units)

      await field.retype('abc{Enter}')

      expect(screen.getByText(pitchHint(units))).toBeInTheDocument()
      expect(field.input).toHaveAttribute('aria-invalid', 'true')
      expect(field.sent()).toEqual([])
    },
  )

  it.each([
    { units: 'imperial', text: '70/12' },
    { units: 'metric', text: '85\u00b0' },
  ] as const)('says the range for $text in $units units', async ({ units, text }) => {
    const field = renderPitchField(units)

    await field.retype(`${text}{Enter}`)

    expect(screen.getByText(pitchRangeMessage(units))).toBeInTheDocument()
    expect(field.input).toHaveAttribute('aria-invalid', 'true')
    expect(field.sent()).toEqual([])
  })

  it.each([
    { ending: 'Enter', key: '{Enter}' },
    { ending: 'a blur', key: '{Tab}' },
  ])('says what to type for an emptied field at $ending', async ({ key }) => {
    const field = renderPitchField('imperial')
    await field.user.clear(field.input)

    await field.user.keyboard(key)

    expect(screen.getByText(pitchHint('imperial'))).toBeInTheDocument()
    expect(field.sent()).toEqual([])
  })
})

describe('the sentence that says what to type', () => {
  it('goes when a readable pitch is applied', async () => {
    const field = renderPitchField('imperial')
    await field.retype('abc{Enter}')
    expect(screen.getByText(pitchHint('imperial'))).toBeInTheDocument()

    await field.retype('9{Enter}')

    expect(screen.queryByText(pitchHint('imperial'))).not.toBeInTheDocument()
    expect(field.input).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('goes when the stored pitch changes from elsewhere', async () => {
    const field = renderPitchField('imperial')
    await field.retype('abc')
    await field.user.tab()
    expect(screen.getByText(pitchHint('imperial'))).toBeInTheDocument()

    field.changeElsewhere(0.75)

    expect(screen.queryByText(pitchHint('imperial'))).not.toBeInTheDocument()
    expect(field.input).toHaveValue('9')
  })
})
