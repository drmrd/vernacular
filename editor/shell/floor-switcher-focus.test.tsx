import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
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
