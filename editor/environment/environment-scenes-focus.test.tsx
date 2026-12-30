import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import {
  DEFAULT_ENVIRONMENT_STATE,
  RENAME_ENVIRONMENT_SCENE,
  type EnvironmentScene,
  type ProjectCommand,
} from '../../core'
import { pressesAtTheWindow } from '../design-system/window-keys-test-support'
import { EnvironmentScenes } from './environment-scenes'

afterEach(cleanup)

const WINTER: EnvironmentScene = {
  id: 'scene-winter-dusk',
  name: 'Winter dusk',
  observedAt: '2026-12-21T16:30',
  weather: { cloudCover: 0.2 },
}
const SPRING: EnvironmentScene = {
  id: 'scene-spring-morning',
  name: 'Spring morning',
  observedAt: '2026-03-20T08:00',
  weather: { cloudCover: 0.4 },
}
const NEW_NAME = 'Winter noon'

type RenameSceneCommand = ProjectCommand<typeof RENAME_ENVIRONMENT_SCENE>

async function startRename(scenes: EnvironmentScene[], scene: EnvironmentScene) {
  const user = userEvent.setup()
  const dispatch = vi.fn()
  render(
    <EnvironmentScenes
      scenes={scenes}
      environment={DEFAULT_ENVIRONMENT_STATE}
      onEnvironmentChange={vi.fn()}
      dispatch={dispatch}
    />,
  )
  await user.click(screen.getByRole('button', { name: `Rename ${scene.name}` }))
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: `Rename ${scene.name}` })
  return { user, field, dispatch }
}

/** Holds the scenes as the project does, so that a rename relabels the row. */
function ScenesThatRename() {
  const [scenes, setScenes] = useState([WINTER])
  const rename = (command: ProjectCommand) => {
    if (command.type !== RENAME_ENVIRONMENT_SCENE) return
    const { id, name } = (command as RenameSceneCommand).params
    setScenes((held) => held.map((scene) => (scene.id === id ? { ...scene, name } : scene)))
  }
  return (
    <EnvironmentScenes
      scenes={scenes}
      environment={DEFAULT_ENVIRONMENT_STATE}
      onEnvironmentChange={vi.fn()}
      dispatch={rename}
    />
  )
}

describe('the rename field of a saved scene when it opens', () => {
  it('has the focus with the whole name selected, so typing replaces the name', async () => {
    const { user, field, dispatch } = await startRename([WINTER], WINTER)

    expect(field).toHaveFocus()
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, WINTER.name.length])
    await user.keyboard(`${NEW_NAME}{Enter}`)

    expect(dispatch.mock.calls).toEqual([
      [
        {
          type: RENAME_ENVIRONMENT_SCENE,
          params: { id: WINTER.id, name: NEW_NAME },
          description: expect.any(String),
        },
      ],
    ])
  })

  it('keeps the form and the focus on an Escape that is part of a text composition', async () => {
    const { field } = await startRename([WINTER], WINTER)

    fireEvent.keyDown(field, { key: 'Escape', isComposing: true })

    expect(field).toBeInTheDocument()
    expect(field).toHaveFocus()
  })
})

const endings: [string, (user: UserEvent, field: HTMLElement) => Promise<void>][] = [
  ['Enter', (user, field) => user.type(field, '{Enter}')],
  ['Save name', (user) => user.click(screen.getByRole('button', { name: 'Save name' }))],
  ['Escape', (user, field) => user.type(field, '{Escape}')],
]

describe('the end of a rename of a saved scene', () => {
  it.each(endings)(
    'puts the focus on the Rename button of the same scene after %s',
    async (_way, end) => {
      const { user, field } = await startRename([WINTER, SPRING], SPRING)

      await end(user, field)

      expect(screen.getByRole('button', { name: `Rename ${SPRING.name}` })).toHaveFocus()
    },
  )

  it('puts the focus on the Rename button under its new label', async () => {
    const user = userEvent.setup()
    render(<ScenesThatRename />)
    await user.click(screen.getByRole('button', { name: `Rename ${WINTER.name}` }))
    const field = screen.getByRole('textbox', { name: `Rename ${WINTER.name}` })
    await user.clear(field)

    await user.type(field, `${NEW_NAME}{Enter}`)

    expect(screen.getByRole('button', { name: `Rename ${NEW_NAME}` })).toHaveFocus()
  })
})

const renameButton = () => screen.getByRole('button', { name: `Rename ${WINTER.name}` })

// user-event never marks a keydown as a repeat, so the repeats are fired by hand.
describe('a held key in a rename of a saved scene', () => {
  it('does not submit the name field with a held Enter', async () => {
    const { field } = await startRename([WINTER], WINTER)

    const isDefaultAllowed = fireEvent.keyDown(field, { key: 'Enter', repeat: true })

    expect(isDefaultAllowed).toBe(false)
  })

  it('keeps the default of a fresh Enter in the name field', async () => {
    const { field } = await startRename([WINTER], WINTER)

    const isDefaultAllowed = fireEvent.keyDown(field, { key: 'Enter' })

    expect(isDefaultAllowed).toBe(true)
  })

  it('does not press the Rename button of the scene with a held Enter', () => {
    render(<ScenesThatRename />)

    const isDefaultAllowed = fireEvent.keyDown(renameButton(), { key: 'Enter', repeat: true })

    expect(isDefaultAllowed).toBe(false)
  })

  it('keeps the default of a fresh Enter on the Rename button of the scene', () => {
    render(<ScenesThatRename />)

    const isDefaultAllowed = fireEvent.keyDown(renameButton(), { key: 'Enter' })

    expect(isDefaultAllowed).toBe(true)
  })

  it('keeps an Escape that cancelled the rename from the window while it is held', async () => {
    const { user, field } = await startRename([WINTER], WINTER)
    await user.type(field, '{Escape}')
    const heard = pressesAtTheWindow('Escape')

    fireEvent.keyDown(renameButton(), { key: 'Escape', repeat: true })

    expect(heard).not.toHaveBeenCalled()
  })

  it('lets a fresh Escape on the Rename button reach the window', async () => {
    const { user, field } = await startRename([WINTER], WINTER)
    await user.type(field, '{Escape}')
    const heard = pressesAtTheWindow('Escape')

    await user.keyboard('{Escape}')

    expect(heard).toHaveBeenCalledTimes(1)
  })
})
