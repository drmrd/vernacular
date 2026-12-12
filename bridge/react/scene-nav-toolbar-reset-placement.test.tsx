import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import { SceneNavToolbar } from './scene-nav-toolbar'

afterEach(cleanup)

describe('SceneNavToolbar reset view placement', () => {
  it('leads the camera presets with the reset view button, outside the primary cluster', () => {
    const { container } = render(
      <SceneNavToolbar
        mode="orbit"
        onModeChange={vi.fn()}
        onReset={vi.fn()}
        onPreset={vi.fn()}
        selectionEnabled={false}
        onToggleSelection={vi.fn()}
      />,
    )

    const presets = screen.getByRole('group', { name: /camera presets/i })
    const reset = screen.getByRole('button', { name: 'Reset view' })
    expect(within(presets).getAllByRole('button')[0]).toBe(reset)
    expect(container.querySelector('.scene-nav-toolbar__primary')).not.toContainElement(reset)
  })

  it('still leads the camera presets with the reset view button when no preset handler is given', () => {
    render(
      <SceneNavToolbar
        mode="orbit"
        onModeChange={vi.fn()}
        onReset={vi.fn()}
        selectionEnabled={false}
        onToggleSelection={vi.fn()}
      />,
    )

    const presets = screen.getByRole('group', { name: /camera presets/i })
    const reset = screen.getByRole('button', { name: 'Reset view' })
    expect(within(presets).getAllByRole('button')[0]).toBe(reset)
  })
})
