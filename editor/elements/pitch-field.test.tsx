import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MAXIMUM_ROOF_PITCH, RuleError, type UnitSystem } from '../../core'
import { lengthRejectionMessage } from '../plan/length-rejection-message'
import { PitchField } from './pitch-field'
import { formatPitch, parsePitch, pitchRangeMessage } from './pitch-entry'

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

  it('shows the pitch in the new units when the unit system changes and no edit is pending', () => {
    const { rerender } = renderField('imperial')

    rerender(fieldElement(HALF_PITCH, 'metric', vi.fn()))

    expect(pitchInput()).toHaveValue(formatPitch(HALF_PITCH, 'metric'))
  })

  it('keeps typed text that is not committed when the pitch changes from outside', async () => {
    const user = userEvent.setup()
    const { rerender } = renderField('imperial')
    await replaceText(user, '7')

    rerender(fieldElement(0.75, 'imperial', vi.fn()))

    expect(pitchInput()).toHaveValue('7')
  })

  it('keeps typed text that is not committed when the unit system changes', async () => {
    const user = userEvent.setup()
    const { rerender } = renderField('imperial')
    await replaceText(user, '7')

    rerender(fieldElement(HALF_PITCH, 'metric', vi.fn()))

    expect(pitchInput()).toHaveValue('7')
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

  it('shows the stored pitch after a refused value is blurred and the pitch changes from outside', async () => {
    const user = userEvent.setup()
    const onCommitPitch = vi.fn()
    const { rerender } = renderField('imperial', onCommitPitch)
    await replaceText(user, `${MAXIMUM_ROOF_PITCH * 12 + 1}`)
    await user.tab()

    rerender(fieldElement(0.75, 'imperial', onCommitPitch))

    expect(onCommitPitch).not.toHaveBeenCalled()
    expect(pitchInput()).toHaveValue(formatPitch(0.75, 'imperial'))
    expect(pitchInput()).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps the range sentence and the invalid mark after a refused value is blurred', async () => {
    const user = userEvent.setup()
    renderField('imperial')

    await replaceText(user, `${MAXIMUM_ROOF_PITCH * 12 + 1}`)
    await user.tab()

    expect(screen.getByText(pitchRangeMessage('imperial'))).toBeInTheDocument()
    expect(pitchInput()).toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps the range sentence after blur when the stored pitch is itself refused and is typed again', async () => {
    const user = userEvent.setup()
    const refusedPitch = 0
    const refusedText = formatPitch(refusedPitch, 'imperial')
    expect(parsePitch(refusedText, 'imperial')).toBeNull()
    render(fieldElement(refusedPitch, 'imperial', vi.fn()))

    await replaceText(user, `${refusedText}{Enter}`)
    expect(screen.getByText(pitchRangeMessage('imperial'))).toBeInTheDocument()
    await user.tab()

    expect(screen.getByText(pitchRangeMessage('imperial'))).toBeInTheDocument()
    expect(pitchInput()).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows the metric range sentence and commits nothing for degrees out of range', async () => {
    const user = userEvent.setup()
    const onCommitPitch = vi.fn()
    renderField('metric', onCommitPitch)
    const beyondLimit = Number(formatPitch(MAXIMUM_ROOF_PITCH, 'metric')) + 1

    await replaceText(user, `${beyondLimit}{Enter}`)

    expect(screen.getByText(pitchRangeMessage('metric'))).toBeInTheDocument()
    expect(pitchInput()).toHaveAttribute('aria-invalid', 'true')
    expect(onCommitPitch).not.toHaveBeenCalled()
  })

  it('commits nothing when the typed value is the pitch already stored', async () => {
    const user = userEvent.setup()
    const onCommitPitch = vi.fn()
    renderField('imperial', onCommitPitch)

    await replaceText(user, `${formatPitch(HALF_PITCH, 'imperial')}{Enter}`)
    await user.tab()

    expect(onCommitPitch).not.toHaveBeenCalled()
  })

  it('shows the rejection message and keeps the typed text when the commit is refused', async () => {
    const user = userEvent.setup()
    const refusal = new Error('Command "set-roof-pitch" failed and was rolled back', {
      cause: new RuleError('The roof pitch must be steeper than the eave.'),
    })
    const onCommitPitch = vi.fn(() => {
      throw refusal
    })
    renderField('imperial', onCommitPitch)

    await replaceText(user, '9{Enter}')

    expect(screen.getByText(lengthRejectionMessage(refusal))).toBeInTheDocument()
    expect(pitchInput()).toHaveValue('9')
    expect(pitchInput()).toHaveAttribute('aria-invalid', 'true')
  })
})

describe('PitchField re-typed and refused commits', () => {
  it('commits nothing when the shown metric degrees are typed again for an unrounded pitch', async () => {
    const user = userEvent.setup()
    const onCommitPitch = vi.fn()
    renderField('metric', onCommitPitch)
    const shown = formatPitch(HALF_PITCH, 'metric')
    expect(shown).toBe('26.6')

    await replaceText(user, `${shown}{Enter}`)
    await user.tab()

    expect(onCommitPitch).not.toHaveBeenCalled()
  })

  it('commits nothing when the shown rise in 12 is typed again for an unrounded pitch', async () => {
    const user = userEvent.setup()
    const onCommitPitch = vi.fn()
    const thirtyDegrees = Math.tan(Math.PI / 6)
    render(fieldElement(thirtyDegrees, 'imperial', onCommitPitch))
    const shown = formatPitch(thirtyDegrees, 'imperial')
    expect(shown).toBe('6.93')

    await replaceText(user, `${shown}{Enter}`)
    await user.tab()

    expect(onCommitPitch).not.toHaveBeenCalled()
  })

  it('shows the pitch range sentence when a refused commit carries no cause', async () => {
    const user = userEvent.setup()
    const onCommitPitch = vi.fn(() => {
      throw new Error('Command "set-roof-pitch" failed and was rolled back')
    })
    renderField('imperial', onCommitPitch)

    await replaceText(user, '9{Enter}')

    expect(screen.getByText(pitchRangeMessage('imperial'))).toBeInTheDocument()
    expect(pitchInput()).toHaveAttribute('aria-invalid', 'true')
  })
})
