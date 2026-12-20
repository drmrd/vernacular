import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_METRIC_PREFERENCES, type DispatchOutcome } from '../../core'
import { LengthField } from './length-field'
import { FAULT_SENTENCE, rejectedOutcome, SETTLED_OUTCOME } from './rejected-outcome-test-support'

const LABEL = 'Width'
const REFUSAL_SENTENCE = 'The ground level must be a number within 100 m of floor zero.'

function renderField(onCommitMm: (mm: number) => DispatchOutcome | void) {
  render(
    <LengthField
      inputId="opening-width-o1"
      label={LABEL}
      valueMm={900}
      preferences={DEFAULT_METRIC_PREFERENCES}
      onCommitMm={onCommitMm}
    />,
  )
}

afterEach(cleanup)

describe('LengthField outcomes and faults', () => {
  it('clears the sentence of an earlier refusal when the next commit settles', async () => {
    const user = userEvent.setup()
    const outcomes = [
      rejectedOutcome({ rule: 'site/ground-level', message: REFUSAL_SENTENCE, detail: null }),
      SETTLED_OUTCOME,
    ]
    renderField(vi.fn(() => outcomes.shift()))
    const input = screen.getByLabelText(LABEL)

    await user.clear(input)
    await user.type(input, '-5{Enter}')
    expect(screen.getByText(REFUSAL_SENTENCE)).toBeInTheDocument()
    await user.clear(input)
    await user.type(input, '1.2{Enter}')

    expect(screen.queryByText(REFUSAL_SENTENCE)).not.toBeInTheDocument()
    expect(input).not.toHaveAttribute('aria-invalid')
  })

  it('says the change could not be applied when the commit throws an error with no cause', async () => {
    const user = userEvent.setup()
    const onCommitMm = vi.fn(() => {
      throw new Error('Command "resize-opening" failed and was rolled back')
    })
    renderField(onCommitMm)

    const input = screen.getByLabelText(LABEL)
    await user.clear(input)
    await user.type(input, '1.2{Enter}')

    expect(screen.getByText(FAULT_SENTENCE)).toBeInTheDocument()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveValue('1.2')
  })
})
