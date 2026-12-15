import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MAXIMUM_ROOF_PITCH, type UnitSystem } from '../../core'
import { PitchField } from './pitch-field'
import { pitchRangeMessage } from './pitch-entry'

const INPUT_ID = 'roof-pitch-sample'
const LABEL = 'Pitch'
const HALF_PITCH = 0.5

afterEach(cleanup)

function fieldElement(pitch: number, units: UnitSystem, onCommitPitch: (pitch: number) => void) {
  return (
    <PitchField
      inputId={INPUT_ID}
      label={LABEL}
      pitch={pitch}
      units={units}
      onCommitPitch={onCommitPitch}
    />
  )
}

function renderField(units: UnitSystem, onCommitPitch: (pitch: number) => void = vi.fn()) {
  return render(fieldElement(HALF_PITCH, units, onCommitPitch))
}

function pitchInput() {
  return screen.getByLabelText(LABEL)
}

async function replaceText(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.clear(pitchInput())
  await user.type(pitchInput(), text)
}

describe('PitchField display', () => {
  it('shows the pitch as a rise with "in 12" in an imperial project', () => {
    renderField('imperial')

    expect(pitchInput()).toHaveValue('6')
    expect(screen.getByText('in 12')).toBeInTheDocument()
  })

  it('shows the pitch in degrees in a metric project', () => {
    renderField('metric')

    expect(pitchInput()).toHaveValue('26.6')
    expect(screen.queryByText('in 12')).not.toBeInTheDocument()
  })

  it('shows the new value after the pitch changes from outside, when no edit is pending', () => {
    const { rerender } = renderField('imperial')

    rerender(fieldElement(0.75, 'imperial', vi.fn()))

    expect(pitchInput()).toHaveValue('9')
  })
})

describe('PitchField entry', () => {
  it('commits the parsed pitch on Enter and on blur', async () => {
    const user = userEvent.setup()
    const onCommitPitch = vi.fn()
    renderField('imperial', onCommitPitch)

    await replaceText(user, '9{Enter}')
    await replaceText(user, '3')
    await user.tab()

    expect(onCommitPitch).toHaveBeenCalledTimes(2)
    expect(onCommitPitch.mock.calls[0]?.[0]).toBeCloseTo(0.75, 10)
    expect(onCommitPitch.mock.calls[1]?.[0]).toBeCloseTo(0.25, 10)
  })

  it('commits nothing when the text was not edited', async () => {
    const user = userEvent.setup()
    const onCommitPitch = vi.fn()
    renderField('imperial', onCommitPitch)

    await user.click(pitchInput())
    await user.keyboard('{Enter}')
    await user.tab()

    expect(onCommitPitch).not.toHaveBeenCalled()
  })

  it('shows the range sentence and commits nothing for a value out of range', async () => {
    const user = userEvent.setup()
    const onCommitPitch = vi.fn()
    renderField('imperial', onCommitPitch)

    await replaceText(user, `${MAXIMUM_ROOF_PITCH * 12 + 1}{Enter}`)

    expect(screen.getByText(pitchRangeMessage('imperial'))).toBeInTheDocument()
    expect(pitchInput()).toHaveAttribute('aria-invalid', 'true')
    expect(onCommitPitch).not.toHaveBeenCalled()
  })
})
