import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useMenuButton } from './use-menu-button'
import { pressesAtTheWindow } from './window-keys-test-support'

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

const menuButton = () => screen.getByRole('button', { name: 'Project' })

async function openTheMenu(key = 'Escape') {
  const user = userEvent.setup()
  const heard = pressesAtTheWindow(key)
  render(<MenuHarness />)
  const trigger = menuButton()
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

// user-event never marks a keydown as a repeat, so the repeats are fired by hand.
const ENTER_PLACES: [string, boolean, () => HTMLElement][] = [
  ['the button of a closed menu', false, menuButton],
  ['the button of the open menu', true, menuButton],
  ['an entry', true, () => screen.getByRole('menuitem', { name: 'Open' })],
]

describe.each(ENTER_PLACES)('Enter on %s', (_place, isOpen, target) => {
  async function showTheMenu() {
    const user = userEvent.setup()
    render(<MenuHarness />)
    if (isOpen) await user.click(menuButton())
  }

  it('presses nothing while it is held', async () => {
    await showTheMenu()

    const isDefaultAllowed = fireEvent.keyDown(target(), { key: 'Enter', repeat: true })

    expect(isDefaultAllowed).toBe(false)
  })

  it('keeps its default for a fresh press', async () => {
    await showTheMenu()

    const isDefaultAllowed = fireEvent.keyDown(target(), { key: 'Enter' })

    expect(isDefaultAllowed).toBe(true)
  })
})

describe('a held Escape that has closed a menu', () => {
  it('goes no further from the button of the closed menu', async () => {
    const { user, heard, trigger } = await openTheMenu()
    await user.keyboard('{Escape}')
    expect(trigger).toHaveFocus()

    fireEvent.keyDown(trigger, { key: 'Escape', repeat: true })

    expect(heard).not.toHaveBeenCalled()
  })
})

describe('a held key other than Enter and Escape', () => {
  it('goes on from the button of a closed menu', () => {
    const heard = pressesAtTheWindow('ArrowDown')
    render(<MenuHarness />)

    fireEvent.keyDown(menuButton(), { key: 'ArrowDown', repeat: true })

    expect(heard).toHaveBeenCalledTimes(1)
  })
})

describe('a press on the list of a menu, beside its entries', () => {
  async function pressTheListAndThen(key: string) {
    const { user, heard, trigger } = await openTheMenu(key)
    await user.click(screen.getByRole('menu'))
    await user.keyboard(`{${key}}`)
    return { heard, trigger }
  }

  it('leaves Escape to close the menu and go no further', async () => {
    const { heard, trigger } = await pressTheListAndThen('Escape')

    expect(screen.queryByRole('menu')).toBeNull()
    expect(trigger).toHaveFocus()
    expect(heard).not.toHaveBeenCalled()
  })

  it('leaves ArrowDown to focus the first entry and go no further', async () => {
    const { heard } = await pressTheListAndThen('ArrowDown')

    expect(screen.getByRole('menuitem', { name: 'New' })).toHaveFocus()
    expect(heard).not.toHaveBeenCalled()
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
