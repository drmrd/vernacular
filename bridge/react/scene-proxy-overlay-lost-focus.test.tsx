import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SceneProxyOverlay } from './scene-proxy-overlay'

afterEach(cleanup)

function wallProxies(numbers: readonly number[]) {
  return numbers.map((n) => ({ id: `wall:w${n}`, label: `Wall ${n}`, x: 20 * n, y: 20 }))
}

function overlay(numbers: readonly number[]) {
  return (
    <>
      <SceneProxyOverlay
        proxies={wallProxies(numbers)}
        selectedIds={new Set()}
        onSelect={vi.fn()}
      />
      <button type="button">Elsewhere</button>
    </>
  )
}

function wall(n: number): HTMLElement {
  return screen.getByRole('option', { name: `Wall ${n}` })
}

function entries(): HTMLElement {
  return screen.getByRole('group', { name: '3D elements' })
}

function focusWall(n: number, numbers: readonly number[] = [1, 2, 3]) {
  const view = render(overlay(numbers))
  act(() => wall(n).focus())
  return (next: readonly number[]) => view.rerender(overlay(next))
}

describe('the 3D list when the entry with the focus goes', () => {
  it.each([
    ['the next entry', { lost: 2, after: [1, 3], next: 3 }],
    ['the entry before, when it was the last', { lost: 3, after: [1, 2], next: 2 }],
    ['the next survivor, when its neighbor goes too', { lost: 1, after: [3], next: 3 }],
  ])('puts the focus on %s', (_, { lost, after, next }) => {
    const show = focusWall(lost)

    show(after)

    expect(wall(next)).toHaveFocus()
    expect(wall(next).tabIndex).toBe(0)
  })

  it('puts the focus on the group of the 3D view when the list is emptied', () => {
    const show = focusWall(1, [1])

    show([])

    expect(entries()).toHaveFocus()
  })

  it('puts the focus on the group when none of the old entries is left', () => {
    const show = focusWall(2)

    show([4, 5])

    expect(entries()).toHaveFocus()
    expect(wall(4).tabIndex).toBe(0)
  })

  it('leaves the focus on the neighbor when the lost entry comes back', () => {
    const show = focusWall(2)

    show([1, 3])
    show([1, 2, 3])

    expect(wall(3)).toHaveFocus()
  })

  it('takes no focus that the user has moved elsewhere', async () => {
    const show = focusWall(2)
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
    await userEvent.click(elsewhere)

    show([1, 3])

    expect(elsewhere).toHaveFocus()
  })
})
