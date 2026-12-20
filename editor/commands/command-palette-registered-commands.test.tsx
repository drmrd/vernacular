import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  EnvironmentSessionProvider,
  SelectionProvider,
  createActiveFloorStore,
  createEnvironmentSessionStore,
  createSelectionStore,
  useActiveFloorId,
  useEditorSession,
  useEnvironmentSessionStore,
  useSceneGraph,
  useSelection,
} from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { BUILTIN_ELEMENT_KINDS, createEmptyProject, createFloor } from '../../core'
import { ViewModeProvider, useViewMode } from '../viewport/view-mode'
import { SnapPreferencesProvider } from '../plan/snap-preferences-provider'
import { createSnapPreferencesStore } from '../plan/snap-preferences-store'
import { useSnapPreferencesStore } from '../plan/snap-preferences-context'
import { CommandPalette } from './command-palette'
import { CommandPaletteProvider, useCommandPalette } from './command-context'
import { createCommandSet } from './command-set'
import { useKeybindings } from './use-keybindings'

afterEach(cleanup)

// The palette should list exactly what the keys run, so nothing can drift between
// the two. Save is the proof: it only exists when the editor can save, so it is
// registered by the layer that owns the keys rather than assembled by the palette.
function PaletteHarness({ onSave }: { onSave?: (() => void) | undefined }) {
  const session = useEditorSession()
  const selection = useSelection()
  const activeFloorId = useActiveFloorId()
  const graph = useSceneGraph()
  const palette = useCommandPalette()
  const view = useViewMode()
  const snapStore = useSnapPreferencesStore()
  const environment = useEnvironmentSessionStore()
  const commands = createCommandSet({ view, snapStore, environment, onSave })
  useKeybindings(commands, {
    session,
    selection,
    graph,
    kinds: BUILTIN_ELEMENT_KINDS,
    activeFloorId,
    armedToolKeepsSelection: false,
    openPalette: palette.open,
  })
  return (
    <>
      <button type="button" onClick={palette.open}>
        Open the palette
      </button>
      <CommandPalette />
    </>
  )
}

function renderPalette(onSave?: () => void) {
  const session = createEditorSession(paletteProject())
  render(
    <EditorSessionProvider session={session}>
      <SelectionProvider store={createSelectionStore()}>
        <ActiveFloorProvider store={createActiveFloorStore('ground')}>
          <ViewModeProvider>
            <SnapPreferencesProvider store={createSnapPreferencesStore()}>
              <EnvironmentSessionProvider store={createEnvironmentSessionStore()}>
                <CommandPaletteProvider>
                  <PaletteHarness onSave={onSave} />
                </CommandPaletteProvider>
              </EnvironmentSessionProvider>
            </SnapPreferencesProvider>
          </ViewModeProvider>
        </ActiveFloorProvider>
      </SelectionProvider>
    </EditorSessionProvider>,
  )
}

function paletteProject() {
  const project = createEmptyProject({
    name: 'Test',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'ground' })]
  return project
}

describe('CommandPalette', () => {
  it('lists what the keybinding layer registered, Save included', async () => {
    renderPalette(vi.fn())

    await userEvent.click(screen.getByRole('button', { name: 'Open the palette' }))

    const dialog = screen.getByRole('dialog', { name: 'Command palette' })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeInTheDocument()
  })

  it('offers no Save when the editor has no way to save', async () => {
    renderPalette()

    await userEvent.click(screen.getByRole('button', { name: 'Open the palette' }))

    const dialog = screen.getByRole('dialog', { name: 'Command palette' })
    expect(within(dialog).queryByRole('button', { name: 'Save' })).toBeNull()
  })
})
