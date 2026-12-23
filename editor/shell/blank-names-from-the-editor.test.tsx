import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_ENVIRONMENT_STATE, type EnvironmentScene } from '../../core'
import { EnvironmentScenes } from '../environment/environment-scenes'
import { CardRenameForm } from '../projects/card-rename-form'
import { renderEditorShell } from './editor-shell-test-support'

beforeEach(() => {
  vi.stubGlobal('navigator', {})
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const SCENE: EnvironmentScene = {
  id: 'scene-dusk',
  name: 'Dusk',
  observedAt: '2026-12-21T16:30',
  weather: { cloudCover: 0.2 },
}

/** Replaces the text of the field and presses Enter. */
async function enter(user: ReturnType<typeof userEvent.setup>, field: HTMLElement, text: string) {
  await user.clear(field)
  await user.type(field, `${text}{Enter}`)
}

function renderScenes(scenes: EnvironmentScene[]) {
  const dispatch = vi.fn()
  render(
    <EnvironmentScenes
      scenes={scenes}
      environment={DEFAULT_ENVIRONMENT_STATE}
      onEnvironmentChange={vi.fn()}
      dispatch={dispatch}
    />,
  )
  return dispatch
}

describe('a blank name typed in the editor', () => {
  it('saves no scene, and a padded name saves one under the trimmed name', async () => {
    const user = userEvent.setup()
    const dispatch = renderScenes([])
    const save = async (text: string) => {
      const field = screen.getByLabelText(/scene name/i)
      await user.clear(field)
      await user.type(field, text)
      await user.click(screen.getByRole('button', { name: /save scene/i }))
    }

    await save('   ')
    expect(dispatch).not.toHaveBeenCalled()
    await save('  Noon  ')

    expect(dispatch.mock.calls[0]![0]).toHaveProperty('params.scene.name', 'Noon')
  })

  it('renames no scene, and a padded name renames it to the trimmed name', async () => {
    const user = userEvent.setup()
    const dispatch = renderScenes([SCENE])
    await user.click(screen.getByRole('button', { name: 'Rename Dusk' }))
    const field = screen.getByRole('textbox', { name: 'Rename Dusk' })

    await enter(user, field, '   ')
    expect(dispatch).not.toHaveBeenCalled()
    await enter(user, field, '  Noon  ')

    expect(dispatch.mock.calls[0]![0]).toHaveProperty('params', { id: SCENE.id, name: 'Noon' })
  })

  it('saves no project name from a card', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn(() => Promise.resolve(true))
    render(<CardRenameForm name="Sample plan" onSave={onSave} onCancel={vi.fn()} />)

    await enter(user, screen.getByRole('textbox', { name: 'Project name' }), '   ')

    expect(onSave).not.toHaveBeenCalled()
  })

  it('leaves the name of the floor, and a name with letters replaces it', async () => {
    const user = userEvent.setup()
    const { session } = renderEditorShell()
    const rename = async (text: string) => {
      await user.click(screen.getByRole('button', { name: /rename floor/i }))
      await enter(user, screen.getByRole('textbox', { name: /floor name/i }), text)
    }

    await rename('   ')
    expect(session.getProject().floors[0]?.name).toBe('Ground')
    await rename('Parlor')

    expect(session.getProject().floors[0]?.name).toBe('Parlor')
  })

  it('leaves the name of the open project, and a name with letters replaces it', async () => {
    const user = userEvent.setup()
    const { session } = renderEditorShell()
    const rename = async (text: string) => {
      await user.click(screen.getByRole('button', { name: /^project$/i }))
      await user.click(screen.getByRole('menuitem', { name: /^rename$/i }))
      await enter(user, screen.getByRole('textbox', { name: /project name/i }), text)
    }

    await rename('   ')
    expect(session.getProject().meta.name).toBe('Test')
    await rename('Cedar Hollow')

    expect(session.getProject().meta.name).toBe('Cedar Hollow')
  })
})
