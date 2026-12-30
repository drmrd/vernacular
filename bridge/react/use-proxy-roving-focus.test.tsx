import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SceneProxyOverlay } from './scene-proxy-overlay'

afterEach(cleanup)

const ONE_PROXY = [{ id: 'wall:w1', label: 'Wall 1', x: 10, y: 20 }]
const THREE_PROXIES = [
  ...ONE_PROXY,
  { id: 'wall:w2', label: 'Wall 2', x: 30, y: 20 },
  { id: 'wall:w3', label: 'Wall 3', x: 50, y: 20 },
]

function entryNamed(name: string): HTMLElement {
  return screen.getByRole('option', { name })
}

function focusTheFirstOfThree(): void {
  render(<SceneProxyOverlay proxies={THREE_PROXIES} selectedIds={new Set()} onSelect={vi.fn()} />)
  act(() => entryNamed('Wall 1').focus())
}

/** False when the list claimed the press. */
function leftStandingOnTheFocus(key: string): boolean {
  return fireEvent.keyDown(document.activeElement!, { key })
}

describe('an arrow key in the list of the 3D pane', () => {
  it.each(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])(
    'is claimed for %s in a list with one entry, where the focus has nowhere to go',
    (key) => {
      render(<SceneProxyOverlay proxies={ONE_PROXY} selectedIds={new Set()} onSelect={vi.fn()} />)
      const entry = screen.getByRole('option', { name: 'Wall 1' })
      entry.focus()

      const leftStanding = fireEvent.keyDown(entry, { key })

      expect(leftStanding).toBe(false)
      expect(entry).toHaveFocus()
    },
  )
})

describe('a key in a list of the 3D pane with more entries', () => {
  it('moves the focus with each arrow key, wraps at both ends, and claims every press', () => {
    focusTheFirstOfThree()

    for (const [key, name] of [
      ['ArrowDown', 'Wall 2'],
      ['ArrowRight', 'Wall 3'],
      ['ArrowDown', 'Wall 1'],
      ['ArrowUp', 'Wall 3'],
      ['ArrowLeft', 'Wall 2'],
      ['ArrowUp', 'Wall 1'],
      ['ArrowLeft', 'Wall 3'],
      ['ArrowRight', 'Wall 1'],
    ] as const) {
      expect(leftStandingOnTheFocus(key)).toBe(false)
      expect(entryNamed(name)).toHaveFocus()
    }
  })

  it('leaves Home alone on the first entry, and claims End and Home when they move the focus', () => {
    focusTheFirstOfThree()

    expect(leftStandingOnTheFocus('Home')).toBe(true)
    expect(entryNamed('Wall 1')).toHaveFocus()
    expect(leftStandingOnTheFocus('End')).toBe(false)
    expect(entryNamed('Wall 3')).toHaveFocus()
    expect(leftStandingOnTheFocus('Home')).toBe(false)
    expect(entryNamed('Wall 1')).toHaveFocus()
  })
})

describe('an entry of the 3D list that takes the focus without a key', () => {
  it('has the only tab stop, and the next arrow starts there', () => {
    focusTheFirstOfThree()

    act(() => entryNamed('Wall 3').focus())

    const stops = screen.getAllByRole('option').filter((option) => option.tabIndex === 0)
    expect(stops).toEqual([entryNamed('Wall 3')])
    expect(leftStandingOnTheFocus('ArrowUp')).toBe(false)
    expect(entryNamed('Wall 2')).toHaveFocus()
  })
})
