import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SceneDisplayMenu } from './scene-display-menu'

afterEach(cleanup)

function renderedDisplayButton() {
  render(
    <SceneDisplayMenu>
      <button type="button">Surface edges</button>
    </SceneDisplayMenu>,
  )
  return screen.getByRole('button', { name: 'Display' })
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

/** Closes the open panel with an Escape that is still down afterwards. */
async function closedWithAHeldEscape() {
  const user = userEvent.setup()
  const display = renderedDisplayButton()
  await user.click(display)
  await user.keyboard('{Escape>}')
  expect(display).toHaveAttribute('aria-expanded', 'false')
  expect(display).toHaveFocus()
  return { user, display }
}

// user-event never marks a keydown as a repeat, so the repeats are fired by hand.
describe('Escape on the Display button after it closed the panel', () => {
  it('is not heard at the window while it is held', async () => {
    const { display } = await closedWithAHeldEscape()
    const heard = escapesAtTheWindow()

    fireEvent.keyDown(display, { key: 'Escape', repeat: true })

    expect(heard).not.toHaveBeenCalled()
  })

  it('is heard at the window at the next press', async () => {
    const { user } = await closedWithAHeldEscape()
    const heard = escapesAtTheWindow()

    await user.keyboard('{/Escape}{Escape}')

    expect(heard).toHaveBeenCalledTimes(1)
  })
})

describe('Enter on the Display button', () => {
  it('presses nothing while it is held', () => {
    const display = renderedDisplayButton()

    const isDefaultAllowed = fireEvent.keyDown(display, { key: 'Enter', repeat: true })

    expect(isDefaultAllowed).toBe(false)
  })

  it('keeps its default for a fresh press', () => {
    const display = renderedDisplayButton()

    const isDefaultAllowed = fireEvent.keyDown(display, { key: 'Enter' })

    expect(isDefaultAllowed).toBe(true)
  })

  it('keeps the default of a held Enter on a toggle inside the panel', async () => {
    await userEvent.click(renderedDisplayButton())
    const toggle = screen.getByRole('button', { name: 'Surface edges' })

    const isDefaultAllowed = fireEvent.keyDown(toggle, { key: 'Enter', repeat: true })

    expect(isDefaultAllowed).toBe(true)
  })
})
