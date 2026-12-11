import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { createEnvironmentSessionStore } from '../../bridge'
import type { ViewMode } from '../viewport/view-mode'
import type { CommandContext } from './command'
import { CommandPaletteDialog } from './command-palette'
import { createViewStyleCommand } from './view-style-commands'

afterEach(cleanup)

const ROW_NAME = 'Switch between Daylight and Drafting'

function renderPaletteIn(mode: ViewMode) {
  const command = createViewStyleCommand(
    { mode, setMode: vi.fn() },
    createEnvironmentSessionStore(),
  )
  render(
    <CommandPaletteDialog commands={[command]} context={{} as CommandContext} onClose={vi.fn()} />,
  )
}

describe('the palette row that switches the view style', () => {
  it('shows the T key in the split view', () => {
    renderPaletteIn('split')

    const row = screen.getByRole('button', { name: ROW_NAME })
    expect(row).toHaveTextContent('T')
    expect(row).toHaveAttribute('aria-keyshortcuts', 'T')
  })

  it('is not listed in the plan-only view, where the style is never read', () => {
    renderPaletteIn('plan')

    expect(screen.queryByRole('button', { name: ROW_NAME })).toBeNull()
  })
})
