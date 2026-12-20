import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_METRIC_PREFERENCES, type DispatchOutcome } from '../../core'
import { LengthField } from './length-field'
import { rejectedOutcome } from './rejected-outcome-test-support'

const LABEL = 'Ground level'
const NOTICE = 'Measured from the top of the first floor.'
const UNPARSEABLE_HINT = 'Enter a number, or a length such as 2.4 m or 8 ft 6 in.'

interface Handlers {
  onCommitMm: (mm: number) => void
  onClear?: () => DispatchOutcome | void
}

function renderField({ onCommitMm, onClear }: Handlers) {
  render(
    <LengthField
      inputId="site-ground-level"
      label={LABEL}
      valueMm={-900}
      preferences={DEFAULT_METRIC_PREFERENCES}
      onCommitMm={onCommitMm}
      onClear={onClear}
      notice={NOTICE}
    />,
  )
  return screen.getByLabelText(LABEL)
}

function hint() {
  return document.querySelector('.ds-field__hint')
}

afterEach(cleanup)

describe('LengthField with a clear action', () => {
  it('calls the clear action once, and commits nothing, when the text is emptied and Enter is pressed', async () => {
    const onCommitMm = vi.fn()
    const onClear = vi.fn()
    const user = userEvent.setup()
    const input = renderField({ onCommitMm, onClear })

    await user.clear(input)
    await user.type(input, '{Enter}')

    expect(onClear).toHaveBeenCalledTimes(1)
    expect(onCommitMm).not.toHaveBeenCalled()
  })

  it('calls the clear action once, and commits nothing, when the text is emptied and the field is left', async () => {
    const onCommitMm = vi.fn()
    const onClear = vi.fn()
    const user = userEvent.setup()
    const input = renderField({ onCommitMm, onClear })

    await user.clear(input)
    await user.tab()

    expect(onClear).toHaveBeenCalledTimes(1)
    expect(onCommitMm).not.toHaveBeenCalled()
  })

  it('treats text of only spaces as empty', async () => {
    const onCommitMm = vi.fn()
    const onClear = vi.fn()
    const user = userEvent.setup()
    const input = renderField({ onCommitMm, onClear })

    await user.clear(input)
    await user.type(input, '   {Enter}')

    expect(onClear).toHaveBeenCalledTimes(1)
    expect(onCommitMm).not.toHaveBeenCalled()
  })

  it('leaves the field valid and keeps showing the notice after clearing', async () => {
    const user = userEvent.setup()
    const input = renderField({ onCommitMm: vi.fn(), onClear: vi.fn() })

    await user.clear(input)
    await user.type(input, '{Enter}')

    expect(input).not.toHaveAttribute('aria-invalid')
    expect(hint()).toHaveTextContent(NOTICE)
  })

  it('shows the sentence of a rule the clear action was refused by, as it does for a rejected commit', async () => {
    const onClear = vi.fn(() =>
      rejectedOutcome({
        rule: 'site/ground-level',
        message: 'The ground level cannot be cleared while a porch needs it.',
        detail: null,
      }),
    )
    const user = userEvent.setup()
    const input = renderField({ onCommitMm: vi.fn(), onClear })

    await user.clear(input)
    await user.type(input, '{Enter}')

    expect(hint()).toHaveTextContent('The ground level cannot be cleared while a porch needs it.')
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('commits a typed length and never calls the clear action', async () => {
    const onCommitMm = vi.fn()
    const onClear = vi.fn()
    const user = userEvent.setup()
    const input = renderField({ onCommitMm, onClear })

    await user.clear(input)
    await user.type(input, '-0.6{Enter}')

    expect(onCommitMm).toHaveBeenCalledTimes(1)
    expect(onCommitMm).toHaveBeenCalledWith(-600)
    expect(onClear).not.toHaveBeenCalled()
  })

  it('calls the clear action exactly once when Enter is pressed and the field is then left', async () => {
    const onCommitMm = vi.fn()
    const onClear = vi.fn()
    const user = userEvent.setup()
    const input = renderField({ onCommitMm, onClear })

    await user.clear(input)
    await user.type(input, '{Enter}')
    await user.tab()

    expect(onClear).toHaveBeenCalledTimes(1)
    expect(onCommitMm).not.toHaveBeenCalled()
  })

  it('shows the unchanged length again when a clear leaves the value as it was', async () => {
    const user = userEvent.setup()
    const input = renderField({ onCommitMm: vi.fn(), onClear: vi.fn() })
    const shownBefore = (input as HTMLInputElement).value

    await user.clear(input)
    await user.type(input, '{Enter}')

    expect(shownBefore).not.toBe('')
    expect(input).toHaveValue(shownBefore)
  })
})

describe('LengthField without a clear action', () => {
  it('still rejects an emptied field with the hint about accepted lengths', async () => {
    const onCommitMm = vi.fn()
    const user = userEvent.setup()
    const input = renderField({ onCommitMm })

    await user.clear(input)
    await user.type(input, '{Enter}')

    expect(hint()).toHaveTextContent(UNPARSEABLE_HINT)
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(onCommitMm).not.toHaveBeenCalled()
  })
})
