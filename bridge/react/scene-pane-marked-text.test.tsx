import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ScenePaneShell } from './scene-pane-shell'

const PANEL_TEXT = 'Invented cottage, north room'

afterEach(() => {
  cleanup()
  window.getSelection()?.removeAllRanges()
  document.body.replaceChildren()
})

/** Marks a line of text that stands outside the 3D pane, as a drag over a panel does. */
function markPanelText(): void {
  const line = document.createElement('p')
  line.textContent = PANEL_TEXT
  document.body.appendChild(line)
  window.getSelection()!.selectAllChildren(line)
  expect(window.getSelection()!.toString()).toBe(PANEL_TEXT)
}

describe('a press in the 3D view while text is marked', () => {
  it.each([
    ['on the view', undefined],
    [
      'on a part of the view that keeps the press to itself',
      (event: { stopPropagation: () => void }) => event.stopPropagation(),
    ],
  ])('drops the marking, pressed %s', (_where, onPointerDown) => {
    render(
      <ScenePaneShell mode="orbit" aimGuide>
        <button type="button" onPointerDown={onPointerDown}>
          canvas stand-in
        </button>
      </ScenePaneShell>,
    )
    markPanelText()

    fireEvent.pointerDown(screen.getByRole('button', { name: 'canvas stand-in' }))

    expect(window.getSelection()!.toString()).toBe('')
  })
})
