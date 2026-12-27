import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { successorOf, useRovingEntries } from '..'

afterEach(cleanup)

const ENTRIES = ['Wall 1', 'Wall 2', 'Wall 3']

type Ends = 'stop' | 'wrap'

interface EntryListProps {
  readonly ids: readonly string[]
  readonly ends: Ends
}

function EntryList({ ids, ends }: EntryListProps) {
  // A new list on each render, as a caller that maps its elements to ids passes it.
  const roving = useRovingEntries([...ids], ends)
  return (
    <>
      <div
        role="listbox"
        aria-label="Entries"
        tabIndex={-1}
        ref={roving.containerRef}
        onFocus={roving.onFocus}
        onKeyDown={(event) => {
          if (roving.moveFocus(event.key)) event.preventDefault()
        }}
      >
        {ids.map((id, index) => (
          <div
            key={id}
            role="option"
            aria-selected={false}
            tabIndex={index === roving.focusIndex ? 0 : -1}
          >
            {id}
          </div>
        ))}
        <button type="button">Not an entry</button>
      </div>
      <button type="button" onClick={() => roving.focusEntry(2)}>
        Go to the third
      </button>
      <output>{roving.focusIndex}</output>
    </>
  )
}

function entry(name: string): HTMLElement {
  return screen.getByRole('option', { name })
}

function expectTheOnlyTabStop(name: string): void {
  const stops = screen.getAllByRole('option').filter((option) => option.tabIndex === 0)
  expect(stops).toEqual([entry(name)])
}

function renderEntries(ends: Ends, ids: readonly string[] = ENTRIES) {
  const view = render(<EntryList ids={ids} ends={ends} />)
  return (next: readonly string[]) => view.rerender(<EntryList ids={next} ends={ends} />)
}

function focusOn(name: string): void {
  act(() => entry(name).focus())
}

/** Whether the key moved the focus, which is when the list claims it. */
function moves(key: string, target: Element = document.activeElement!): boolean {
  return !fireEvent.keyDown(target, { key })
}

describe('a key in a roving list that stops at its ends', () => {
  it.each([
    ['ArrowDown', 'Wall 3'],
    ['ArrowRight', 'Wall 3'],
    ['ArrowUp', 'Wall 1'],
    ['ArrowLeft', 'Wall 1'],
    ['Home', 'Wall 1'],
    ['End', 'Wall 3'],
  ])('moves the focus and the tab stop with %s from the second entry', (key, name) => {
    renderEntries('stop')
    focusOn('Wall 2')

    expect(moves(key)).toBe(true)

    expect(entry(name)).toHaveFocus()
    expectTheOnlyTabStop(name)
  })

  it.each([
    ['Wall 1', ['ArrowUp', 'ArrowLeft', 'Home', 'Tab']],
    ['Wall 3', ['ArrowDown', 'ArrowRight', 'End']],
  ])('moves nothing from %s for a key that has nowhere to go', (name, keys) => {
    renderEntries('stop')
    focusOn(name)

    for (const key of keys) expect(moves(key)).toBe(false)

    expect(entry(name)).toHaveFocus()
    expectTheOnlyTabStop(name)
  })
})

describe('a key in a roving list that wraps', () => {
  it('goes from either end to the other, and to either end with Home and End', () => {
    renderEntries('wrap')
    focusOn('Wall 1')

    for (const [key, name] of [
      ['ArrowUp', 'Wall 3'],
      ['ArrowDown', 'Wall 1'],
      ['ArrowLeft', 'Wall 3'],
      ['ArrowRight', 'Wall 1'],
      ['End', 'Wall 3'],
      ['Home', 'Wall 1'],
    ] as const) {
      expect(moves(key)).toBe(true)
      expect(entry(name)).toHaveFocus()
    }
  })

  it('moves nothing in a list with one entry', () => {
    renderEntries('wrap', ['Wall 1'])
    focusOn('Wall 1')

    for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End']) expect(moves(key)).toBe(false)

    expect(entry('Wall 1')).toHaveFocus()
  })
})

describe('a roving list with no entries', () => {
  it('has the place 0 and moves nothing', () => {
    renderEntries('stop', [])
    const list = screen.getByRole('listbox')

    for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End']) {
      expect(moves(key, list)).toBe(false)
    }

    expect(screen.getByRole('status')).toHaveTextContent(/^0$/)
  })
})

describe('the tab stop of a roving list', () => {
  it('goes to an entry that is clicked, and the next arrow starts there', async () => {
    const user = userEvent.setup()
    renderEntries('stop')

    await user.click(entry('Wall 2'))
    expectTheOnlyTabStop('Wall 2')
    await user.keyboard('{ArrowDown}')

    expect(entry('Wall 3')).toHaveFocus()
  })

  it('stays when something in the list that is no entry takes the focus', async () => {
    const user = userEvent.setup()
    renderEntries('stop')
    await user.click(entry('Wall 2'))

    await user.click(screen.getByRole('button', { name: 'Not an entry' }))

    expectTheOnlyTabStop('Wall 2')
  })

  it('goes with the focus to the entry that the caller names', async () => {
    const user = userEvent.setup()
    renderEntries('stop')

    await user.click(screen.getByRole('button', { name: 'Go to the third' }))

    expect(entry('Wall 3')).toHaveFocus()
    expectTheOnlyTabStop('Wall 3')
  })

  it('stays on the successor when the lost entry comes back, and follows it when it goes', () => {
    const show = renderEntries('stop')
    focusOn('Wall 2')
    act(() => entry('Wall 2').blur())

    show(['Wall 1', 'Wall 3'])
    expectTheOnlyTabStop('Wall 3')
    show(ENTRIES)
    expectTheOnlyTabStop('Wall 3')
    show(['Wall 1', 'Wall 2'])

    expectTheOnlyTabStop('Wall 2')
  })

  it('goes to the successor when another entry arrives in the same update', () => {
    const show = renderEntries('stop')
    focusOn('Wall 2')
    act(() => entry('Wall 2').blur())

    show(['Wall 1', 'Wall 3', 'Wall 4'])

    expectTheOnlyTabStop('Wall 3')
  })

  it('has the place 0 when the list is emptied, and starts at the first of new entries', () => {
    const show = renderEntries('stop')
    focusOn('Wall 3')

    show([])
    expect(screen.getByRole('status')).toHaveTextContent(/^0$/)
    show(ENTRIES)

    expectTheOnlyTabStop('Wall 1')
  })
})

describe('successorOf', () => {
  it.each([
    ['the first entry', { lost: 'a', after: ['b', 'c', 'd'], next: 'b' }],
    ['an entry in the middle', { lost: 'b', after: ['a', 'c', 'd'], next: 'c' }],
    ['the last entry', { lost: 'd', after: ['a', 'b', 'c'], next: 'c' }],
    ['an entry that goes with the one after it', { lost: 'b', after: ['a', 'd'], next: 'd' }],
    ['an entry that goes with all after it', { lost: 'c', after: ['a'], next: 'a' }],
    ['an entry whose survivors changed places', { lost: 'b', after: ['d', 'c'], next: 'c' }],
    ['an entry that goes as others arrive', { lost: 'b', after: ['x', 'a', 'd'], next: 'd' }],
  ])('gives the first survivor after %s, else the last one before it', (_, row) => {
    expect(successorOf(row.lost, ['a', 'b', 'c', 'd'], row.after)).toBe(row.next)
  })

  it.each([
    ['is empty', []],
    ['holds none of the old entries', ['x', 'y']],
  ])('gives nothing when the new list %s', (_, after) => {
    expect(successorOf('b', ['a', 'b', 'c'], after)).toBeUndefined()
  })
})
