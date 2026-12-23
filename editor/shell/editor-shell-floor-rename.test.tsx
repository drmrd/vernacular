import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderEditorShell } from './editor-shell-test-support'

describe('renaming the active floor from the status bar', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {})
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('undoes two renames in a row in two steps, the first giving back the first name', async () => {
    const user = userEvent.setup()
    const { session } = renderEditorShell({ props: {} })

    for (const name of ['Main', 'Parlor']) {
      await user.click(screen.getByRole('button', { name: /rename floor/i }))
      const input = screen.getByRole('textbox', { name: /floor name/i })
      await user.clear(input)
      await user.type(input, `${name}{Enter}`)
    }
    expect(session.getProject().floors[0]?.name).toBe('Parlor')
    act(() => session.undo())
    expect(session.getProject().floors[0]?.name).toBe('Main')
    act(() => session.undo())

    expect(session.getProject().floors[0]?.name).toBe('Ground')
    expect(session.canUndo()).toBe(false)
  })
})
