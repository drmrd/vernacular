import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_METRIC_PREFERENCES, type DispatchOutcome } from '../../core'
import { LengthField } from './length-field'
import { rejectedOutcome } from './rejected-outcome-test-support'

afterEach(cleanup)

const LABEL = 'Width'
const NOTICE = 'Follows the other side'

type Commit = (mm: number) => DispatchOutcome | void

/** A field of 900 mm whose owner can turn it read-only, with the reason, and editable again. */
function renderField(commit: Commit = () => undefined) {
  const onCommitMm = vi.fn(commit)
  const field = (readOnly: boolean) => (
    <LengthField
      inputId="length-under-test"
      label={LABEL}
      valueMm={900}
      preferences={DEFAULT_METRIC_PREFERENCES}
      onCommitMm={onCommitMm}
      {...(readOnly && { readOnly, notice: NOTICE })}
    />
  )
  const { rerender } = render(field(false))
  return {
    input: screen.getByLabelText(LABEL),
    onCommitMm,
    turnReadOnly: () => rerender(field(true)),
    turnEditable: () => rerender(field(false)),
  }
}

async function replaceText(input: HTMLElement, keys: string): Promise<void> {
  const user = userEvent.setup()
  await user.clear(input)
  await user.type(input, keys)
}

const refuse: Commit = (mm) =>
  rejectedOutcome({
    rule: 'length/positive',
    message: 'Width must be a positive length',
    detail: { label: LABEL, valueMm: mm },
  })

const COMMIT_GESTURES = [
  ['Enter', '{Enter}'],
  ['blur', '{Tab}'],
] as const

describe('a length field that turns read-only', () => {
  it.each<{ draft: string; keys: string; commit?: Commit }>([
    { draft: 'a refused length', keys: '5{Enter}', commit: refuse },
    { draft: 'an entry that is no length', keys: 'abc{Enter}' },
    { draft: 'an unfinished entry', keys: '1.2' },
  ])('drops $draft and its error, and shows the stored value', async ({ keys, commit }) => {
    const { input, onCommitMm, turnReadOnly, turnEditable } = renderField(commit)
    await replaceText(input, keys)

    turnReadOnly()

    expect(input).toHaveValue('0.9')
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).toHaveAccessibleDescription(NOTICE)

    const commitsSoFar = onCommitMm.mock.calls.length
    turnEditable()
    await userEvent.setup().tab()
    expect(input).toHaveValue('0.9')
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(onCommitMm).toHaveBeenCalledTimes(commitsSoFar)
  })

  it('shows the stored value in the picked unit', async () => {
    const { input, turnReadOnly } = renderField()
    const picker = screen.getByRole('group', { name: `${LABEL} unit` })
    await userEvent.setup().click(within(picker).getByRole('button', { name: 'cm' }))
    await replaceText(input, 'abc{Enter}')

    turnReadOnly()

    expect(input).toHaveValue('90')
    expect(within(picker).getByRole('button', { name: 'cm', pressed: true })).toBeInTheDocument()
  })
})

describe('a read-only length field', () => {
  it.each(COMMIT_GESTURES)(
    'stores nothing on %s after it turned read-only during an edit',
    async (_gesture, keys) => {
      const { input, onCommitMm, turnReadOnly } = renderField()
      await replaceText(input, '1.2')
      turnReadOnly()

      await userEvent.setup().keyboard(keys)

      expect(onCommitMm).not.toHaveBeenCalled()
    },
  )

  it.each(COMMIT_GESTURES)(
    'stores nothing on %s when it was read-only before anything was typed',
    async (_gesture, keys) => {
      const user = userEvent.setup()
      const { input, onCommitMm, turnReadOnly } = renderField()
      turnReadOnly()

      await user.type(input, '5')
      await user.keyboard(keys)

      expect(onCommitMm).not.toHaveBeenCalled()
    },
  )
})
