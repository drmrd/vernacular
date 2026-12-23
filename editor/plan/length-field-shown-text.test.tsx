import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  type DispatchOutcome,
} from '../../core'
import { LengthField } from './length-field'
import { rejectedOutcome } from './rejected-outcome-test-support'

const LABEL = 'Width'
/** Shows as 0.805 m, which reads back as 805 mm. */
const STORED_MM = 804.8
const SHOWN_TEXT = '0.805'
const REFUSAL_SENTENCE = 'Width must be at least 100 mm.'

function renderField(
  onCommitMm: (mm: number) => DispatchOutcome | void = vi.fn(),
  { valueMm, preferences } = { valueMm: STORED_MM, preferences: DEFAULT_METRIC_PREFERENCES },
) {
  render(
    <>
      <LengthField
        inputId="opening-width"
        label={LABEL}
        valueMm={valueMm}
        preferences={preferences}
        onCommitMm={onCommitMm}
      />
      <button type="button">Elsewhere</button>
    </>,
  )
  const user = userEvent.setup()
  const input = screen.getByLabelText(LABEL)
  const retype = async (text: string) => {
    await user.clear(input)
    await user.type(input, text)
  }
  const unitButton = (unit: string) =>
    within(screen.getByRole('group', { name: `${LABEL} unit` })).getByRole('button', { name: unit })
  return { onCommitMm, user, input, retype, unitButton }
}

afterEach(cleanup)

describe('LengthField with the text that it shows for its stored length', () => {
  it.each([
    { ending: 'Enter', keys: '{Enter}' },
    { ending: 'a blur', keys: '{Tab}' },
  ])('commits nothing when the text is typed again and ended by $ending', async ({ keys }) => {
    const { onCommitMm, user, input, retype } = renderField()

    await retype(SHOWN_TEXT)
    await user.keyboard(keys)

    expect(onCommitMm).not.toHaveBeenCalled()
    expect(input).toHaveValue(SHOWN_TEXT)
  })

  it('commits nothing on Enter when the text was not changed', async () => {
    const { onCommitMm, user, input } = renderField()

    await user.click(input)
    await user.keyboard('{Enter}')

    expect(onCommitMm).not.toHaveBeenCalled()
  })

  it('shows the stored length, not the rounded one, in another unit', async () => {
    // Shows as 7.999 ft, which reads back as 95.99 in.
    const { onCommitMm, user, input, retype, unitButton } = renderField(vi.fn(), {
      valueMm: 2438,
      preferences: DEFAULT_IMPERIAL_PREFERENCES,
    })
    expect(input).toHaveValue('7.999')

    await retype('7.999')
    await user.click(unitButton('in'))
    expect(input).toHaveValue('95.98')
    await user.click(input)
    await user.keyboard('{Enter}')

    expect(onCommitMm).not.toHaveBeenCalled()
  })

  it('drops the sentence of a refused length when the text is typed again', async () => {
    const { onCommitMm, input, retype } = renderField(
      vi.fn(() =>
        rejectedOutcome({
          rule: 'chimney/footprint-measure',
          message: REFUSAL_SENTENCE,
          detail: null,
        }),
      ),
    )
    await retype('0.05{Enter}')
    expect(input).toHaveAccessibleDescription(REFUSAL_SENTENCE)

    await retype(`${SHOWN_TEXT}{Enter}`)

    expect(input).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByText(REFUSAL_SENTENCE)).not.toBeInTheDocument()
    expect(onCommitMm).toHaveBeenCalledTimes(1)
  })
})
