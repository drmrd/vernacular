import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderEditorShell } from './editor-shell-test-support'

describe('EditorShell status bar tool label', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {})
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows the active tool label in the status bar as the tool changes', async () => {
    const user = userEvent.setup()
    renderEditorShell()

    expect(screen.getByText('Tool: Select')).toBeInTheDocument()

    const tools = screen.getByRole('navigation', { name: /tools/i })
    await user.click(within(tools).getByRole('radio', { name: /wall/i }))

    expect(screen.getByText('Tool: Wall')).toBeInTheDocument()
  })
})
