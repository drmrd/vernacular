import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { ProjectMenu } from './project-menu'

afterEach(cleanup)

const NAME = 'Eastmore Farmstead'

async function startRename() {
  const user = userEvent.setup()
  render(<ProjectMenu onNewProject={vi.fn()} projectName={NAME} onRename={vi.fn()} />)
  await user.click(screen.getByRole('button', { name: 'Project' }))
  await user.click(screen.getByRole('menuitem', { name: 'Rename' }))
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Project name' })
  return { user, field }
}

const endings: [string, (user: UserEvent, field: HTMLElement) => Promise<void>][] = [
  ['Enter', (user, field) => user.type(field, '{Enter}')],
  ['Save name', (user) => user.click(screen.getByRole('button', { name: 'Save name' }))],
  ['Escape', (user, field) => user.type(field, '{Escape}')],
]

describe('the focus during a rename of the project', () => {
  it('goes from the Rename item to Project name with the whole name selected', async () => {
    const { field } = await startRename()

    expect(field).toHaveFocus()
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, NAME.length])
  })

  it.each(endings)('goes back to the Project button after %s', async (_way, end) => {
    const { user, field } = await startRename()

    await end(user, field)

    expect(screen.getByRole('button', { name: 'Project' })).toHaveFocus()
  })
})

// user-event never marks a keydown as a repeat, so the repeat is fired by hand.
describe('Enter in Project name', () => {
  it('does not submit the form while it is held', async () => {
    const { field } = await startRename()

    const isDefaultAllowed = fireEvent.keyDown(field, { key: 'Enter', repeat: true })

    expect(isDefaultAllowed).toBe(false)
  })

  it('keeps its default for a fresh press', async () => {
    const { field } = await startRename()

    const isDefaultAllowed = fireEvent.keyDown(field, { key: 'Enter' })

    expect(isDefaultAllowed).toBe(true)
  })
})
