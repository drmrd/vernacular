import { afterEach, describe, it, expect } from 'vitest'
import { render, screen, act, cleanup } from '@testing-library/react'
import { createEmptyProject } from '../../core'
import { createSelectionStore } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { useAuthoringWithWallRun } from './wall-drawing-test-support'

afterEach(cleanup)

const selection = createSelectionStore()

function Plan({ session }: { session: ReturnType<typeof createEditorSession> }) {
  const { announcement } = useAuthoringWithWallRun({
    session,
    selection,
    tool: 'draw-wall',
    activeFloorId: null,
  })
  return <output data-testid="announcement">{announcement}</output>
}

describe('Enter under the wall tool in a project with no floor', () => {
  it('does nothing: the key is not prevented and nothing is announced', () => {
    const project = createEmptyProject({
      name: 'T',
      units: 'metric',
      period: 'modern',
      appVersion: '0.0.0',
    })
    project.floors = []
    render(<Plan session={createEditorSession(project)} />)
    const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true })

    act(() => {
      window.dispatchEvent(event)
    })

    expect(event.defaultPrevented).toBe(false)
    expect(screen.getByTestId('announcement').textContent).toBe('')
  })
})
