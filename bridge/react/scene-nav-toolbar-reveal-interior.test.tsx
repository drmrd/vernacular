import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SceneNavToolbar } from './scene-nav-toolbar'

afterEach(cleanup)

const baseProps = {
  mode: 'orbit' as const,
  onModeChange: vi.fn(),
  onReset: vi.fn(),
  colorTemperatureK: 6500,
  onColorTemperatureChange: vi.fn(),
}

const REVEAL_REASON =
  'Thins the walls between the orbit camera and the rooms. Walk mode is already inside them.'

function revealButtons(): HTMLElement[] {
  return within(screen.getByRole('group', { name: 'Reveal interior' })).getAllByRole('button')
}

function revealButton(name: string): HTMLElement {
  return within(screen.getByRole('group', { name: 'Reveal interior' })).getByRole('button', {
    name,
  })
}

describe('SceneNavToolbar reveal-interior states', () => {
  it('renders a Reveal interior group of three buttons, Off, Near, and Always', () => {
    render(<SceneNavToolbar {...baseProps} />)

    expect(revealButtons()).toEqual([
      revealButton('Off'),
      revealButton('Near'),
      revealButton('Always'),
    ])
  })

  it('names the group by its visible Reveal interior caption', () => {
    render(<SceneNavToolbar {...baseProps} />)

    const group = screen.getByRole('group', { name: 'Reveal interior' })
    const caption = screen.getByText('Reveal')

    expect(caption).toBeVisible()
    expect(caption.textContent).toBe('Reveal interior')
    expect(group).toHaveAttribute('aria-labelledby', caption.id)
    expect(group).not.toHaveAttribute('aria-label')
  })

  it('shows Reveal as the caption and keeps interior for assistive technology only', () => {
    render(<SceneNavToolbar {...baseProps} />)

    const caption = screen.getByText('Reveal')
    const hidden = caption.querySelector('.scene-nav-toolbar__hidden-text')

    expect(hidden?.textContent).toBe(' interior')
    expect(screen.getByRole('group', { name: 'Reveal interior' })).toBeInTheDocument()
  })

  it('marks Near pressed by default and the other two unpressed', () => {
    render(<SceneNavToolbar {...baseProps} />)

    expect(revealButton('Near')).toHaveAttribute('aria-pressed', 'true')
    expect(revealButton('Off')).toHaveAttribute('aria-pressed', 'false')
    expect(revealButton('Always')).toHaveAttribute('aria-pressed', 'false')
  })

  it('reports the chosen state on a click without pressing it itself', async () => {
    const onRevealInteriorChange = vi.fn()
    render(
      <SceneNavToolbar
        {...baseProps}
        revealInterior="off"
        onRevealInteriorChange={onRevealInteriorChange}
      />,
    )

    await userEvent.click(revealButton('Always'))
    await userEvent.click(revealButton('Near'))

    expect(onRevealInteriorChange.mock.calls).toEqual([['always'], ['when-close']])
    expect(revealButton('Off')).toHaveAttribute('aria-pressed', 'true')
    expect(revealButton('Always')).toHaveAttribute('aria-pressed', 'false')
    expect(revealButton('Near')).toHaveAttribute('aria-pressed', 'false')
  })

  it('marks all three inert in walk mode with the orbit-only reason', async () => {
    const onRevealInteriorChange = vi.fn()
    render(
      <SceneNavToolbar
        {...baseProps}
        mode="walk"
        onRevealInteriorChange={onRevealInteriorChange}
      />,
    )

    const buttons = revealButtons()
    expect(buttons).toHaveLength(3)
    for (const button of buttons) {
      expect(button).toHaveAttribute('aria-disabled', 'true')
      expect(button).toHaveAccessibleDescription(REVEAL_REASON)
      await userEvent.click(button)
    }
    expect(onRevealInteriorChange).not.toHaveBeenCalled()
  })
})
