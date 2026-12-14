import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, act, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CommandBar } from './command-bar'
import { CommandPalette } from './command-palette'
import { CommandPaletteProvider } from './command-context'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  EnvironmentSessionProvider,
  SelectionProvider,
  createActiveFloorStore,
  createEnvironmentSessionStore,
  createSelectionStore,
} from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { addWall, createEmptyProject, createFloor, placeFurniture, type Project } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { ViewModeProvider } from '../viewport/view-mode'
import { SnapPreferencesProvider } from '../plan/snap-preferences-provider'
import { createSnapPreferencesStore } from '../plan/snap-preferences-store'
import { sofaPiece } from './editor-commands-test-support'

function projectWithFloor(): Project {
  const project = createEmptyProject({
    name: 'Test',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'g' })]
  return project
}

function renderCommandBar() {
  const session = createEditorSession(projectWithFloor())
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore('g')
  render(
    <EditorSessionProvider session={session}>
      <SelectionProvider store={selection}>
        <ActiveFloorProvider store={activeFloor}>
          <ViewModeProvider>
            <SnapPreferencesProvider store={createSnapPreferencesStore()}>
              <EnvironmentSessionProvider store={createEnvironmentSessionStore()}>
                <CommandPaletteProvider>
                  <CommandBar />
                  <CommandPalette />
                </CommandPaletteProvider>
              </EnvironmentSessionProvider>
            </SnapPreferencesProvider>
          </ViewModeProvider>
        </ActiveFloorProvider>
      </SelectionProvider>
    </EditorSessionProvider>,
  )
  return { session, selection }
}

describe('CommandBar', () => {
  afterEach(() => {
    cleanup()
  })

  it('shows undo and redo controls and a palette opener', () => {
    renderCommandBar()

    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Redo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Command palette' })).toBeInTheDocument()
  })

  it('disables undo until there is history, then undoing reverts a wall', async () => {
    const { session } = renderCommandBar()

    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()

    await act(async () => {
      session.dispatch(addWall('g', { x: 0, y: 0 }, { x: 1000, y: 0 }))
    })

    expect(screen.getByRole('button', { name: 'Undo' })).not.toBeDisabled()
    expect(session.getSceneGraph().walls.length).toBe(1)

    await act(async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    })

    expect(session.getSceneGraph().walls.length).toBe(0)
  })

  it('undoes in one click everything one Delete from the palette removed', async () => {
    const { session, selection } = renderCommandBar()
    await act(async () => {
      session.dispatch(placeFurniture('g', sofaPiece('f1')))
      session.dispatch(placeFurniture('g', sofaPiece('f2')))
      selection.setSelection(['furniture:f1', 'furniture:f2'].map(elementRefOf))
    })
    await userEvent.click(screen.getByRole('button', { name: 'Command palette' }))
    const dialog = screen.getByRole('dialog', { name: 'Command palette' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete selection' }))
    expect(session.getProject().floors[0]!.furniture).toHaveLength(0)

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))

    expect(session.getProject().floors[0]!.furniture).toHaveLength(2)
  })
})
