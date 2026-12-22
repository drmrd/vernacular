import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ToolEntry } from '../tools/tool-entry'
import type { ViewMode } from '../viewport/view-mode'
import { mountShell } from './shell-tool-test-support'

afterEach(cleanup)

const MARKER: ToolEntry = { id: 'marker', label: 'Marker', cursor: 'crosshair' }

// Escape is settled once every listener on the keystroke has had its say, so the press is flushed,
// and the task that ends it has passed, before the tool is read.
async function pressEscape(): Promise<void> {
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve))
  })
}

// The shell mounts no plan here, as in the 3D-only view, so what returns the tool to Select is the
// shell and not a plan that may be hidden.
describe.each<ViewMode>(['plan', 'split', 'preview'])('Escape in the %s view', (viewMode) => {
  it('returns an armed tool to Select', async () => {
    const shell = mountShell({ tools: [MARKER], initialTool: MARKER.id, viewMode })

    await pressEscape()

    expect(shell.activeTool()).toBe('select')
  })

  it('leaves Select as it is', async () => {
    const shell = mountShell({ tools: [MARKER], viewMode })

    await pressEscape()

    expect(shell.activeTool()).toBe('select')
  })
})
