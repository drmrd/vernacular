import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useKeptFocus } from '..'

afterEach(cleanup)

const ENTRIES = ['Wall 1', 'Wall 2']

interface EntryListProps {
  readonly entries: readonly string[]
  readonly place: (lost: HTMLElement) => void
  readonly isNaming?: boolean
}

function EntryList({ entries, place, isNaming = false }: EntryListProps) {
  const kept = useKeptFocus<HTMLDivElement>(place)
  return (
    <>
      <div {...kept}>
        {entries.map((entry) => (
          <button key={entry}>{entry}</button>
        ))}
      </div>
      <button>Elsewhere</button>
      {isNaming ? <input aria-label="New name" autoFocus /> : null}
    </>
  )
}

function renderEntries() {
  const user = userEvent.setup()
  const place = vi.fn<(lost: HTMLElement) => void>()
  const view = render(<EntryList entries={ENTRIES} place={place} />)
  const keepOnly = (...entries: string[]) =>
    view.rerender(<EntryList entries={entries} place={place} />)
  /** Removes the first entry and mounts a field that takes the focus, in one commit. */
  const replaceFirstWithAField = () =>
    view.rerender(<EntryList entries={ENTRIES.slice(1)} place={place} isNaming />)
  const button = (name: string) => screen.getByRole('button', { name })
  return { user, place, keepOnly, replaceFirstWithAField, button }
}

describe('useKeptFocus', () => {
  it('places the focus once when the focused child is removed', async () => {
    const { user, place, keepOnly, button } = renderEntries()
    const focused = button('Wall 1')
    await user.click(focused)

    keepOnly('Wall 2')
    keepOnly('Wall 2')

    expect(place.mock.calls).toEqual([[focused]])
  })

  it('follows the focus from one child to another', async () => {
    const { user, place, keepOnly, button } = renderEntries()
    await user.click(button('Wall 1'))
    const focused = button('Wall 2')
    await user.click(focused)

    keepOnly('Wall 1')

    expect(place.mock.calls).toEqual([[focused]])
  })

  it.each([
    ['had moved to another element', () => screen.getByRole('button', { name: 'Elsewhere' })],
    ['had been left on the page body', () => document.body],
  ])('takes no focus that %s before the removal', async (_state, elsewhere) => {
    const { user, place, keepOnly, button } = renderEntries()
    await user.click(button('Wall 1'))
    await user.click(elsewhere())

    keepOnly('Wall 2')

    expect(place).not.toHaveBeenCalled()
  })

  it('takes no focus from a field that mounts as the focused child is removed', async () => {
    const { user, place, replaceFirstWithAField, button } = renderEntries()
    await user.click(button('Wall 1'))

    replaceFirstWithAField()

    expect(place).not.toHaveBeenCalled()
    expect(screen.getByRole('textbox', { name: 'New name' })).toHaveFocus()
  })

  it('does nothing when another child is removed', async () => {
    const { user, place, keepOnly, button } = renderEntries()
    await user.click(button('Wall 1'))

    keepOnly('Wall 1')

    expect(place).not.toHaveBeenCalled()
    expect(button('Wall 1')).toHaveFocus()
  })
})
