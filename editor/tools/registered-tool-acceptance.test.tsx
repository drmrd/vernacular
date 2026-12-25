import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ToolEntry } from './tool-entry'
import { renderEditorWithRegisteredTool } from './registered-tool-test-support'

const ANNOTATE_ORDER = 5

// Defined here and nowhere in production source: the editor must show, label,
// set the cursor for, and route a press to it with no other change.
function stampWithSpy(onPointerDown: () => void): ToolEntry {
  return {
    id: 'stamp',
    label: 'Stamp',
    cursor: 'crosshair',
    chip: { section: 'annotate', order: ANNOTATE_ORDER },
    usePointerHandlers: () => ({ onPointerDown }),
  }
}

describe('a tool registered only in a test', () => {
  it('appears as a radio in the tools panel', () => {
    renderEditorWithRegisteredTool(stampWithSpy(vi.fn()))

    expect(screen.getByRole('radio', { name: 'Stamp' })).toBeInTheDocument()
  })

  it('sets the plan cursor to its own once chosen', async () => {
    renderEditorWithRegisteredTool(stampWithSpy(vi.fn()))

    await userEvent.click(screen.getByRole('radio', { name: 'Stamp' }))

    expect(screen.getByLabelText('Floor plan').style.cursor).toBe('crosshair')
  })

  it('receives a pointer press on the plan canvas once chosen', async () => {
    const onPointerDown = vi.fn()
    renderEditorWithRegisteredTool(stampWithSpy(onPointerDown))
    await userEvent.click(screen.getByRole('radio', { name: 'Stamp' }))

    fireEvent(
      screen.getByLabelText('Floor plan'),
      new MouseEvent('pointerdown', { bubbles: true, button: 0 }),
    )

    expect(onPointerDown).toHaveBeenCalledTimes(1)
  })
})
