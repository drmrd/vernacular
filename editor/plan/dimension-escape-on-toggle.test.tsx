import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { renderEditorWithRegisteredTool } from '../tools/registered-tool-test-support'
import type { ToolEntry } from '../tools/tool-entry'
import { focusUnrelatedCheckbox } from './unrelated-checkbox-test-support'

afterEach(cleanup)

const ANNOTATE_ORDER = 5
const STEPS_RIGHT = 3

// The editor needs one extra tool entry to render; this one does nothing.
const idleTool: ToolEntry = {
  id: 'idle',
  label: 'Idle',
  cursor: 'default',
  chip: { section: 'annotate', order: ANNOTATE_ORDER },
  usePointerHandlers: () => ({}),
}

async function pressOnWindow(key: string, times = 1): Promise<void> {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }
}

function liveRegionText(): string {
  return document.querySelector('.plan-overlay__live')?.textContent ?? ''
}

describe('Escape on a checkbox during a keyboard measurement with the Dimension tool', () => {
  it('cancels the measurement, says so, and keeps Dimension armed', async () => {
    renderEditorWithRegisteredTool(idleTool)
    await userEvent.click(screen.getByRole('radio', { name: 'Dimension' }))
    act(() => (document.activeElement as HTMLElement).blur())
    await pressOnWindow('Enter')
    await pressOnWindow('ArrowRight', STEPS_RIGHT)
    expect(liveRegionText()).toBe('Candidate at 300, 0')
    focusUnrelatedCheckbox()

    await userEvent.keyboard('{Escape}')
    // The return to Select is decided only after the task that ends the key press.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve))
    })

    expect(liveRegionText()).toBe('Dimension cancelled')
    expect(screen.getByRole('radio', { name: 'Dimension' })).toBeChecked()
  })
})
