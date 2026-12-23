import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AngleField } from './angle-field'
import { DEG_TO_RAD } from './angles'

afterEach(cleanup)

const NOTICE = 'Follows the other side'

/** A field of 30 degrees whose owner can turn it read-only, with the reason, and editable again. */
function renderField() {
  const onCommit = vi.fn()
  const field = (readOnly: boolean) => (
    <AngleField
      inputId="angle-under-test"
      rotation={30 * DEG_TO_RAD}
      onCommit={onCommit}
      {...(readOnly && { readOnly, notice: NOTICE })}
    />
  )
  const { rerender } = render(field(false))
  return {
    input: screen.getByLabelText('Angle (deg)'),
    onCommit,
    turnReadOnly: () => rerender(field(true)),
    turnEditable: () => rerender(field(false)),
  }
}

async function replaceText(input: HTMLElement, keys: string): Promise<void> {
  const user = userEvent.setup()
  await user.clear(input)
  await user.type(input, keys)
}

const COMMIT_GESTURES = [
  ['Enter', '{Enter}'],
  ['blur', '{Tab}'],
] as const

describe('an angle field that turns read-only', () => {
  // The owner of the field keeps 30 degrees, which is how it refuses an angle.
  it.each([
    { draft: 'an angle that its owner refused', keys: '5{Enter}' },
    { draft: 'an entry that is no angle', keys: 'abc{Enter}' },
    { draft: 'an unfinished entry', keys: '60' },
  ])('drops $draft and its error, and shows the stored value', async ({ keys }) => {
    const { input, onCommit, turnReadOnly, turnEditable } = renderField()
    await replaceText(input, keys)

    turnReadOnly()

    expect(input).toHaveValue('30')
    expect(input).not.toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription(NOTICE)

    const commitsSoFar = onCommit.mock.calls.length
    turnEditable()
    await userEvent.setup().tab()
    expect(input).toHaveValue('30')
    expect(input).not.toHaveAttribute('aria-invalid', 'true')
    expect(onCommit).toHaveBeenCalledTimes(commitsSoFar)
  })
})

describe('a read-only angle field', () => {
  it.each(COMMIT_GESTURES)(
    'stores nothing on %s after it turned read-only during an edit',
    async (_gesture, keys) => {
      const { input, onCommit, turnReadOnly } = renderField()
      await replaceText(input, '60')
      turnReadOnly()

      await userEvent.setup().keyboard(keys)

      expect(onCommit).not.toHaveBeenCalled()
    },
  )

  it.each(COMMIT_GESTURES)(
    'stores nothing on %s when it was read-only before anything was typed',
    async (_gesture, keys) => {
      const user = userEvent.setup()
      const { input, onCommit, turnReadOnly } = renderField()
      turnReadOnly()

      await user.type(input, '5')
      await user.keyboard(keys)

      expect(onCommit).not.toHaveBeenCalled()
    },
  )
})
