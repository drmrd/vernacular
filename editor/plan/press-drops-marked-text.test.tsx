import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { addGroundWall, renderEditorShell } from '../shell/editor-shell-test-support'

const PANEL_TEXT = 'Invented cottage, north room'

beforeEach(() => {
  vi.stubGlobal('navigator', {})
})

afterEach(() => {
  cleanup()
  window.getSelection()?.removeAllRanges()
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

function markPanelText(): void {
  const line = document.createElement('p')
  line.textContent = PANEL_TEXT
  document.body.appendChild(line)
  window.getSelection()!.selectAllChildren(line)
  expect(window.getSelection()!.toString()).toBe(PANEL_TEXT)
}

describe('a press on the plan while text is marked', () => {
  it('drops the marking, so that the next copy takes the wall', async () => {
    const { session, selection } = renderEditorShell()
    let wall = ''
    act(() => {
      wall = addGroundWall(session)
    })
    markPanelText()

    fireEvent.pointerDown(screen.getByLabelText('Floor plan'), { button: 0 })

    expect(window.getSelection()!.toString()).toBe('')
    act(() => selection.setSelection([elementRefOf(wall)]))
    fireEvent.keyDown(document.body, { key: 'c', ctrlKey: true })
    fireEvent.keyDown(document.body, { key: 'v', ctrlKey: true })
    await vi.waitFor(() => expect(session.getProject().floors[0]!.walls).toHaveLength(2))
  })
})
