import { describe, it, expect, afterEach, vi } from 'vitest'
import { act, render, screen, cleanup, fireEvent } from '@testing-library/react'
import { SceneChromeProvider } from './scene-chrome'
import { SceneFailureHost } from './scene-failure-host'
import { PLAIN_CANNOT_RENDER } from './scene-failure-probe-test-support'
import { SceneProxyOverlay } from './scene-proxy-overlay'

afterEach(cleanup)

const proxies = [
  { id: 'wall:w1', label: 'Wall 1', x: 10, y: 20 },
  { id: 'room:r1', label: 'Room 1', x: 30, y: 40 },
]

describe('SceneProxyOverlay', () => {
  it('renders an option per entity with its label and selected state', () => {
    render(
      <SceneProxyOverlay proxies={proxies} selectedIds={new Set(['room:r1'])} onSelect={vi.fn()} />,
    )

    expect(screen.getByRole('listbox', { name: /3d entities/i })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Wall 1' })).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByRole('option', { name: 'Room 1' })).toHaveAttribute('aria-selected', 'true')
  })

  it('keeps exactly one option in the tab order', () => {
    render(<SceneProxyOverlay proxies={proxies} selectedIds={new Set()} onSelect={vi.fn()} />)

    const inTabOrder = screen
      .getAllByRole('option')
      .filter((option) => option.getAttribute('tabindex') === '0')
    expect(inTabOrder).toHaveLength(1)
  })

  it('selects an entity when Enter is pressed on its option', () => {
    const onSelect = vi.fn()
    render(<SceneProxyOverlay proxies={proxies} selectedIds={new Set()} onSelect={onSelect} />)

    fireEvent.keyDown(screen.getByRole('option', { name: 'Wall 1' }), { key: 'Enter' })

    expect(onSelect).toHaveBeenCalledWith('wall:w1', false)
  })

  it('announces the current selection in a live region', () => {
    render(
      <SceneProxyOverlay proxies={proxies} selectedIds={new Set(['room:r1'])} onSelect={vi.fn()} />,
    )

    expect(screen.getByRole('status')).toHaveTextContent(/Room 1/)
  })

  it('renders no listbox when there are no entities', () => {
    const { container } = render(
      <SceneProxyOverlay proxies={[]} selectedIds={new Set()} onSelect={vi.fn()} />,
    )

    expect(container.querySelector('[role="listbox"]')).toBeNull()
  })

  it('keeps its options transparent to pointer events so the canvas keeps the pick', () => {
    render(<SceneProxyOverlay proxies={proxies} selectedIds={new Set()} onSelect={vi.fn()} />)

    expect(screen.getByRole('option', { name: 'Wall 1' })).toHaveStyle({ pointerEvents: 'none' })
  })

  it('exposes the proxy name accessibly without painting it over the 3d view', () => {
    render(<SceneProxyOverlay proxies={proxies} selectedIds={new Set()} onSelect={vi.fn()} />)

    const option = screen.getByRole('option', { name: 'Wall 1' })
    expect(option).toBeEmptyDOMElement()
  })

  it('removes itself and its selection status while a failure view is mounted under the same provider', () => {
    const { container } = render(
      <SceneChromeProvider>
        <SceneProxyOverlay proxies={proxies} selectedIds={new Set()} onSelect={vi.fn()} />
        <SceneFailureHost kind="start" />
      </SceneChromeProvider>,
    )

    expect(container.querySelector('.scene-proxy-overlay')).toBeNull()
    expect(screen.queryByRole('listbox', { name: '3D entities' })).toBeNull()
    expect(screen.queryByText('No entity selected')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent(PLAIN_CANNOT_RENDER)
  })
})

function wallProxies(...numbers: number[]) {
  return numbers.map((n) => ({ id: `wall:w${n}`, label: `Wall ${n}`, x: 20 * n, y: 20 }))
}

function wall(n: number): HTMLElement {
  return screen.getByRole('option', { name: `Wall ${n}` })
}

function expectTheOnlyTabStop(n: number): void {
  const stops = screen.getAllByRole('option').filter((option) => option.tabIndex === 0)
  expect(stops).toEqual([wall(n)])
}

function press(key: string): void {
  fireEvent.keyDown(document.activeElement!, { key })
}

/** Goes to the wall with the arrows from the first entry of the list. */
function focusWall(n: number, numbers: number[] = [1, 2, 3, 4]) {
  const list = (next: number[]) => (
    <SceneProxyOverlay proxies={wallProxies(...next)} selectedIds={new Set()} onSelect={vi.fn()} />
  )
  const view = render(list(numbers))
  act(() => wall(numbers[0]!).focus())
  for (let step = 0; step < numbers.indexOf(n); step += 1) press('ArrowDown')
  const focused = wall(n)
  expect(focused).toHaveFocus()
  return { focused, show: (next: number[]) => view.rerender(list(next)) }
}

describe('the focused entry of the 3D list, when another entry goes or comes', () => {
  function expectStillOn(focused: HTMLElement): void {
    expect(wall(3)).toBe(focused)
    expect(focused).toHaveFocus()
    expectTheOnlyTabStop(3)
  }

  it('keeps the focus and the tab stop while an entry before it goes and comes back', () => {
    const { focused, show } = focusWall(3)

    show([2, 3, 4])
    expectStillOn(focused)

    show([1, 2, 3, 4])
    expectStillOn(focused)
  })

  it('keeps both when an entry is added in front of it', () => {
    const { focused, show } = focusWall(3, [2, 3, 4])

    show([1, 2, 3, 4])

    expectStillOn(focused)
  })

  it('is where the arrows start from after an entry before it goes', () => {
    const { show } = focusWall(3)

    show([2, 3, 4])

    press('ArrowDown')
    expect(wall(4)).toHaveFocus()
    press('ArrowUp')
    expect(wall(3)).toHaveFocus()
    press('ArrowUp')
    expect(wall(2)).toHaveFocus()
  })
})

interface LostStop {
  stop: number
  /** The entries at the start, when not the usual four. */
  before?: number[]
  after: number[]
  next: number
}

describe('the tab stop of the 3D list after the focus has left it', () => {
  it.each<[string, LostStop]>([
    ['on the next entry when its entry goes', { stop: 3, after: [1, 2, 4], next: 4 }],
    ['on the entry before when the last one goes', { stop: 4, after: [1, 2, 3], next: 3 }],
    ['on the entry before when all after it go too', { stop: 3, after: [1, 2], next: 2 }],
    [
      'on the next entry when the entry before goes too',
      { stop: 3, before: [1, 2, 3, 4, 5], after: [1, 4, 5], next: 4 },
    ],
  ])('is %s', (_, { stop, before, after, next }) => {
    const { focused, show } = focusWall(stop, before)
    act(() => focused.blur())

    show(after)

    expectTheOnlyTabStop(next)
  })
})
