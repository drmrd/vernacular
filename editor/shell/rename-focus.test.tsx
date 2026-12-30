import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addEnvironmentScene, type EnvironmentScene } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { addGroundWall, renderEditorShell } from './editor-shell-test-support'

const SCENE: EnvironmentScene = {
  id: 'scene-winter-dusk',
  name: 'Winter dusk',
  observedAt: '2026-12-21T16:30',
  weather: { cloudCover: 0.2 },
}
const RENAME_LABEL = `Rename ${SCENE.name}`

describe('renaming a saved scene while a wall is selected', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {})
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('takes a Backspace pressed right after Rename in the name, and keeps the wall', async () => {
    const user = userEvent.setup()
    const { session, selection } = renderEditorShell()
    act(() => {
      selection.select(elementRefOf(addGroundWall(session)))
      session.dispatch(addEnvironmentScene(SCENE))
    })
    await user.click(screen.getByRole('button', { name: RENAME_LABEL }))

    await user.keyboard('{Backspace}')

    expect(session.getProject().floors[0]?.walls).toHaveLength(1)
    const field = screen.getByRole('textbox', { name: RENAME_LABEL })
    expect(field).toHaveFocus()
    expect(field).toHaveValue('')
  })
})
