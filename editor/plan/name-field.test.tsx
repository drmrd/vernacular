import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NameField } from './name-field'

afterEach(cleanup)

function renderField() {
  const onCommit = vi.fn()
  const field = (name: string) => <NameField inputId="name" name={name} onCommit={onCommit} />
  const { rerender } = render(field('Parlor'))
  return {
    onCommit,
    user: userEvent.setup(),
    input: screen.getByRole('textbox', { name: 'Name' }),
    store: (name: string) => rerender(field(name)),
  }
}

describe('NameField', () => {
  it('commits nothing when Enter and Tab leave a text that was not edited', async () => {
    const { user, input, onCommit } = renderField()

    await user.click(input)
    await user.keyboard('{Enter}')
    await user.tab()

    expect(onCommit).not.toHaveBeenCalled()
  })

  it('commits an edited text once for Enter followed by blur', async () => {
    const { user, input, onCommit } = renderField()
    await user.clear(input)

    await user.type(input, 'Study{Enter}')
    await user.tab()

    expect(onCommit.mock.calls).toEqual([['Study']])
  })

  it('takes a new stored name while the text is not edited', () => {
    const { input, store } = renderField()

    store('Study')

    expect(input).toHaveValue('Study')
  })

  it('keeps an edited text when the stored name changes', async () => {
    const { user, input, store } = renderField()
    await user.clear(input)
    await user.type(input, 'Libr')

    store('Study')

    expect(input).toHaveValue('Libr')
  })

  it('takes a new stored name again once an edit is committed', async () => {
    const { user, input, store } = renderField()
    await user.clear(input)
    await user.type(input, 'Library{Enter}')

    store('Study')

    expect(input).toHaveValue('Study')
  })
})
