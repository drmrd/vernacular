import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { pressesAtTheWindow } from '../design-system/window-keys-test-support'
import { FloorSwitcher } from './floor-switcher'

afterEach(cleanup)

const CEILING_MM = 2438
const FLOORS = [
  { id: 'f1', name: 'Ground', elevation: 0, defaultCeilingHeight: CEILING_MM },
  { id: 'f2', name: 'Upper', elevation: 3000, defaultCeilingHeight: CEILING_MM },
]

/** Holds the active floor, so that a click on a floor makes it active. */
function SwitchingFloors({ onRenameFloor }: { onRenameFloor: (id: string, name: string) => void }) {
  const [activeFloorId, setActiveFloorId] = useState('f1')
  return (
    <FloorSwitcher
      floors={FLOORS}
      activeFloorId={activeFloorId}
      onSelectFloor={setActiveFloorId}
      onAddFloor={vi.fn()}
      onRenameFloor={onRenameFloor}
    />
  )
}

async function startRename() {
  const user = userEvent.setup()
  const onRenameFloor = vi.fn()
  render(<SwitchingFloors onRenameFloor={onRenameFloor} />)
  await user.click(screen.getByRole('button', { name: 'Rename floor' }))
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Floor name' })
  return { user, field, onRenameFloor }
}

const endings: [string, (user: UserEvent, field: HTMLElement) => Promise<void>][] = [
  ['Enter', (user, field) => user.type(field, '{Enter}')],
  ['Save name', (user) => user.click(screen.getByRole('button', { name: 'Save name' }))],
  ['Escape', (user, field) => user.type(field, '{Escape}')],
]

describe('the focus during a rename of a floor', () => {
  it('is left alone when the switcher first appears', () => {
    render(<SwitchingFloors onRenameFloor={vi.fn()} />)

    expect(document.body).toHaveFocus()
  })

  it('goes to Floor name with the whole name selected', async () => {
    const { field } = await startRename()

    expect(field).toHaveFocus()
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 'Ground'.length])
  })

  it.each(endings)('goes back to Rename floor after %s', async (_way, end) => {
    const { user, field } = await startRename()

    await end(user, field)

    expect(screen.getByRole('button', { name: 'Rename floor' })).toHaveFocus()
  })

  it('is given back once, so a floor that is clicked after a rename keeps it', async () => {
    const { user, field } = await startRename()
    await user.type(field, '{Enter}')

    await user.click(screen.getByRole('button', { name: 'Upper' }))

    expect(screen.getByRole('button', { name: 'Upper' })).toHaveFocus()
  })

  it('stays on the other floor that the user clicks, which also ends the rename', async () => {
    const { user, field, onRenameFloor } = await startRename()
    await user.clear(field)
    await user.type(field, 'Cellar')

    await user.click(screen.getByRole('button', { name: 'Upper' }))

    expect(field).not.toBeInTheDocument()
    expect(onRenameFloor.mock.calls).toEqual([['f1', 'Cellar']])
    expect(screen.getByRole('button', { name: 'Upper' })).toHaveFocus()
  })
})

const renameButton = () => screen.getByRole('button', { name: 'Rename floor' })

// user-event never marks a keydown as a repeat, so the repeats are fired by hand.
describe('a held key in a rename of a floor', () => {
  it('does not submit Floor name with a held Enter', async () => {
    const { field } = await startRename()

    const isDefaultAllowed = fireEvent.keyDown(field, { key: 'Enter', repeat: true })

    expect(isDefaultAllowed).toBe(false)
  })

  it('keeps the default of a fresh Enter in Floor name', async () => {
    const { field } = await startRename()

    const isDefaultAllowed = fireEvent.keyDown(field, { key: 'Enter' })

    expect(isDefaultAllowed).toBe(true)
  })

  it('does not press Rename floor with a held Enter', () => {
    render(<SwitchingFloors onRenameFloor={vi.fn()} />)

    const isDefaultAllowed = fireEvent.keyDown(renameButton(), { key: 'Enter', repeat: true })

    expect(isDefaultAllowed).toBe(false)
  })

  it('keeps the default of a fresh Enter on Rename floor', () => {
    render(<SwitchingFloors onRenameFloor={vi.fn()} />)

    const isDefaultAllowed = fireEvent.keyDown(renameButton(), { key: 'Enter' })

    expect(isDefaultAllowed).toBe(true)
  })

  it('keeps an Escape that cancelled the rename from the window while it is held', async () => {
    const { user, field } = await startRename()
    await user.type(field, '{Escape}')
    const heard = pressesAtTheWindow('Escape')

    fireEvent.keyDown(renameButton(), { key: 'Escape', repeat: true })

    expect(heard).not.toHaveBeenCalled()
  })

  it('lets a fresh Escape on Rename floor reach the window', async () => {
    const { user, field } = await startRename()
    await user.type(field, '{Escape}')
    const heard = pressesAtTheWindow('Escape')

    await user.keyboard('{Escape}')

    expect(heard).toHaveBeenCalledTimes(1)
  })
})
