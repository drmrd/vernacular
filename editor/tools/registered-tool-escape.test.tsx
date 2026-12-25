import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { claimKeystroke } from '../plan/keyboard-guard'
import { useActiveTool } from './active-tool-context'
import { renderEditorWithRegisteredTool } from './registered-tool-test-support'
import type { ToolEntry } from './tool-entry'

afterEach(cleanup)

const ANNOTATE_ORDER = 5

// The built-in tools that Escape leaves today.
const BUILTIN_TOOLS_ESCAPE_LEAVES = [
  'draw-wall',
  'place-opening',
  'place-furniture',
  'place-stair',
  'dimension',
  'calibrate',
] as const

// A tool that exists only in this test. Optionally it cancels a run on Escape, as the tools that
// own an in-progress run do, by claiming the keystroke.
function stamp(options: { claimsEscape: boolean } = { claimsEscape: false }): ToolEntry {
  return {
    id: 'stamp',
    label: 'Stamp',
    cursor: 'crosshair',
    chip: { section: 'annotate', order: ANNOTATE_ORDER },
    usePointerHandlers: () => {
      useEffect(() => {
        if (!options.claimsEscape) return undefined
        const claim = (event: KeyboardEvent): void => {
          if (event.key === 'Escape') claimKeystroke(event)
        }
        window.addEventListener('keydown', claim)
        return () => window.removeEventListener('keydown', claim)
      }, [])
      return {}
    },
  }
}

// A tool that exists only in this test and arms another tool when the plan is pressed, so a
// built-in tool can be armed without its chip, which may be unavailable or a group.
function launcherOf(target: string): ToolEntry {
  return {
    id: 'launcher',
    label: 'Launcher',
    cursor: 'default',
    chip: { section: 'annotate', order: ANNOTATE_ORDER },
    usePointerHandlers: () => {
      const { setTool } = useActiveTool()
      return { onPointerDown: () => setTool(target) }
    },
  }
}

function endOfKeyPressTask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve))
}

// Escape is settled only after the task that ends the key press, so the press waits for it.
async function pressEscape(target: EventTarget): Promise<void> {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await endOfKeyPressTask()
  })
}

function focusedElement(): EventTarget {
  return document.activeElement ?? document.body
}

describe('Escape at rest under a registered tool', () => {
  it('returns to Select when nothing claimed the key', async () => {
    renderEditorWithRegisteredTool(stamp())
    await userEvent.click(screen.getByRole('radio', { name: 'Stamp' }))

    await pressEscape(focusedElement())

    expect(screen.getByRole('radio', { name: 'Select' })).toBeChecked()
  })

  it('keeps the tool when the tool claimed the key', async () => {
    renderEditorWithRegisteredTool(stamp({ claimsEscape: true }))
    await userEvent.click(screen.getByRole('radio', { name: 'Stamp' }))

    await pressEscape(focusedElement())

    expect(screen.getByRole('radio', { name: 'Stamp' })).toBeChecked()
  })

  it('keeps the tool when the key was typed in a text field', async () => {
    renderEditorWithRegisteredTool(stamp())
    await userEvent.click(screen.getByRole('radio', { name: 'Stamp' }))
    const field = document.body.appendChild(document.createElement('input'))
    field.focus()

    await pressEscape(field)
    field.remove()

    expect(screen.getByRole('radio', { name: 'Stamp' })).toBeChecked()
  })
})

describe('Escape at rest under a built-in tool', () => {
  it.each(BUILTIN_TOOLS_ESCAPE_LEAVES)('returns from %s to Select', async (id) => {
    renderEditorWithRegisteredTool(launcherOf(id))
    await userEvent.click(screen.getByRole('radio', { name: 'Launcher' }))
    fireEvent(
      screen.getByLabelText('Floor plan'),
      new MouseEvent('pointerdown', { bubbles: true, button: 0 }),
    )
    expect(screen.getByRole('radio', { name: 'Select' })).not.toBeChecked()

    await pressEscape(document.body)

    expect(screen.getByRole('radio', { name: 'Select' })).toBeChecked()
  })

  it('leaves Select as it is', async () => {
    renderEditorWithRegisteredTool(stamp())
    expect(screen.getByRole('radio', { name: 'Select' })).toBeChecked()

    await pressEscape(focusedElement())

    expect(screen.getByRole('radio', { name: 'Select' })).toBeChecked()
  })
})
