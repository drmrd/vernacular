import { describe, it, expect, afterEach, vi, onTestFinished } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useMenuButton } from './use-menu-button'

afterEach(cleanup)

function MenuHarness({ onNew = () => {} }: { onNew?: () => void }) {
  const menu = useMenuButton<HTMLDivElement>()
  return (
    <>
      <div ref={menu.containerRef}>
        <button {...menu.triggerProps}>Project</button>
        {menu.open ? (
          <ul {...menu.menuProps}>
            <li role="none">
              <button role="menuitem" onClick={() => menu.choose(onNew)}>
                New
              </button>
            </li>
            <li role="none">
              <button role="menuitem">Open</button>
            </li>
            <li role="none">
              <button role="menuitem">Save</button>
            </li>
          </ul>
        ) : null}
      </div>
      <button>Outside</button>
    </>
  )
}

/** Counts the Escape presses that get as far as the window, where the editor listens. */
function escapesAtTheWindow() {
  const heard = vi.fn()
  const listen = (event: KeyboardEvent) => {
    if (event.key === 'Escape') heard()
  }
  window.addEventListener('keydown', listen)
  onTestFinished(() => window.removeEventListener('keydown', listen))
  return heard
}

async function openTheMenu() {
  const user = userEvent.setup()
  const heard = escapesAtTheWindow()
  render(<MenuHarness />)
  const trigger = screen.getByRole('button', { name: 'Project' })
  await user.click(trigger)
  return { user, heard, trigger }
}

describe('Escape and a menu of useMenuButton', () => {
  it('closes the menu from an entry and goes no further', async () => {
    const { user, heard } = await openTheMenu()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).toBeNull()
    expect(heard).not.toHaveBeenCalled()
  })

  it('closes the open menu from its button and goes no further', async () => {
    const { user, heard, trigger } = await openTheMenu()
    await user.tab({ shift: true })
    expect(trigger).toHaveFocus()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).toBeNull()
    expect(trigger).toHaveFocus()
    expect(heard).not.toHaveBeenCalled()
  })

  it('goes on from the button of a closed menu', async () => {
    const { user, heard } = await openTheMenu()
    await user.keyboard('{Escape}')
    heard.mockClear()

    await user.keyboard('{Escape}')

    expect(heard).toHaveBeenCalledTimes(1)
  })
})

describe('choose of useMenuButton', () => {
  it('gives the button the focus and closes the menu for the chosen action', async () => {
    const user = userEvent.setup()
    const focusedAtChoice: (Element | null)[] = []
    const onNew = vi.fn(() => void focusedAtChoice.push(document.activeElement))
    render(<MenuHarness onNew={onNew} />)
    const trigger = screen.getByRole('button', { name: 'Project' })
    await user.click(trigger)

    await user.click(screen.getByRole('menuitem', { name: 'New' }))

    expect(onNew).toHaveBeenCalledTimes(1)
    expect(focusedAtChoice).toEqual([trigger])
    expect(screen.queryByRole('menu')).toBeNull()
    expect(trigger).toHaveFocus()
  })
})

describe('useMenuButton', () => {
  it('starts closed, opens on the first trigger click, and closes again on the next', async () => {
    const user = userEvent.setup()
    render(<MenuHarness />)

    const trigger = screen.getByRole('button', { name: 'Project' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('menu')).toBeNull()

    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menu')).toBeInTheDocument()

    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('moves focus to the first menu item when the menu opens', async () => {
    const user = userEvent.setup()
    render(<MenuHarness />)

    const trigger = screen.getByRole('button', { name: 'Project' })
    await user.click(trigger)

    const items = screen.getAllByRole('menuitem')
    expect(items[0]).toHaveTextContent('New')
    expect(items[0]).toHaveFocus()
  })

  it('roves focus with the arrow keys, wrapping past the last item and before the first', async () => {
    const user = userEvent.setup()
    render(<MenuHarness />)

    const trigger = screen.getByRole('button', { name: 'Project' })
    await user.click(trigger)

    const items = screen.getAllByRole('menuitem')
    expect(items[0]).toHaveFocus()

    await user.keyboard('{ArrowDown}')
    expect(items[1]).toHaveFocus()

    await user.keyboard('{ArrowDown}')
    expect(items[2]).toHaveFocus()

    await user.keyboard('{ArrowDown}')
    expect(items[0]).toHaveFocus()

    await user.keyboard('{ArrowUp}')
    expect(items[2]).toHaveFocus()
  })

  it('closes the menu and returns focus to the trigger when Escape is pressed', async () => {
    const user = userEvent.setup()
    render(<MenuHarness />)

    const trigger = screen.getByRole('button', { name: 'Project' })
    await user.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).toBeNull()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveFocus()
  })

  it('closes the menu on a pointer-down outside the container', async () => {
    const user = userEvent.setup()
    render(<MenuHarness />)

    const trigger = screen.getByRole('button', { name: 'Project' })
    await user.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()

    const outside = screen.getByRole('button', { name: 'Outside' })
    fireEvent.pointerDown(outside)

    expect(screen.queryByRole('menu')).toBeNull()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})
