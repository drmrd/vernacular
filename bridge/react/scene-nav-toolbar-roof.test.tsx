import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SceneNavToolbar } from './scene-nav-toolbar'

afterEach(cleanup)

const baseProps = {
  mode: 'orbit' as const,
  onModeChange: vi.fn(),
  onReset: vi.fn(),
}

const WHOLE_BUILDING_REASON = 'Roofs show in the whole-building view'

describe('SceneNavToolbar show roof', () => {
  it('offers a Show roof button beside Underground levels', () => {
    render(<SceneNavToolbar {...baseProps} scope="building" />)
    const buttons = screen.getAllByRole('button')
    const roof = screen.getByRole('button', { name: 'Show roof' })
    const underground = screen.getByRole('button', { name: 'Underground levels' })

    expect(Math.abs(buttons.indexOf(roof) - buttons.indexOf(underground))).toBe(1)
  })

  it('presses Show roof while the roof is shown and releases it while it is hidden', () => {
    const { rerender } = render(<SceneNavToolbar {...baseProps} scope="building" showRoof />)
    expect(screen.getByRole('button', { name: 'Show roof' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    rerender(<SceneNavToolbar {...baseProps} scope="building" showRoof={false} />)

    expect(screen.getByRole('button', { name: 'Show roof' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('reports a roof toggle when Show roof is activated in the whole-building view', async () => {
    const onToggleRoof = vi.fn()
    render(<SceneNavToolbar {...baseProps} scope="building" onToggleRoof={onToggleRoof} />)

    await userEvent.click(screen.getByRole('button', { name: 'Show roof' }))

    expect(onToggleRoof).toHaveBeenCalledTimes(1)
  })

  it('keeps Show roof focusable in the one-floor view and says roofs show in the whole building', async () => {
    const onToggleRoof = vi.fn()
    render(<SceneNavToolbar {...baseProps} scope="floor" onToggleRoof={onToggleRoof} />)
    const button = screen.getByRole('button', { name: 'Show roof' })

    expect(button).toHaveAttribute('aria-disabled', 'true')
    button.focus()
    expect(button).toHaveFocus()
    expect(button).toHaveAccessibleDescription(WHOLE_BUILDING_REASON)
    await userEvent.click(button)
    expect(onToggleRoof).not.toHaveBeenCalled()
  })
})
