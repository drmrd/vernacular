import { vi } from 'vitest'
import { createEditorCommands } from './editor-commands'
import type { CommandContext } from './command'
import { createSelectionStore } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import {
  BUILTIN_ELEMENT_KINDS,
  addFloor,
  addWall,
  createEmptyProject,
  createFurnitureInstance,
  type LibraryItem,
  type Project,
} from '../../core'
import { schemaFixture } from '../../core/commands/testing/schema-fixture'
import { FIXTURE_IDS } from '../../core/commands/testing/extensions-fixture'

export function buildContext(): {
  context: CommandContext
  floorId: string
  wallId: string
  openPalette: ReturnType<typeof vi.fn>
} {
  const session = createEditorSession(
    createEmptyProject({
      name: 'Test',
      units: 'metric',
      period: 'modern',
      appVersion: '0.0.0',
    }),
  )
  session.dispatch(addFloor('Ground'))
  const floorId = session.getProject().floors[0]!.id
  session.dispatch(addWall(floorId, { x: 0, y: 0 }, { x: 500, y: 0 }))
  const wallId = session.getProject().floors[0]!.walls[0]!.id

  const selection = createSelectionStore()
  const openPalette = vi.fn()
  const context: CommandContext = {
    session,
    selection,
    graph: session.getSceneGraph(),
    kinds: BUILTIN_ELEMENT_KINDS,
    activeFloorId: floorId,
    armedToolKeepsSelection: false,
    openPalette,
  }

  return { context, floorId, wallId, openPalette }
}

/** A context over the document that holds one element of every built-in kind, and a copy of that document. */
export function documentContext(): { context: CommandContext; before: Project } {
  const session = createEditorSession(schemaFixture())
  const context: CommandContext = {
    session,
    selection: createSelectionStore(),
    graph: session.getSceneGraph(),
    kinds: BUILTIN_ELEMENT_KINDS,
    activeFloorId: FIXTURE_IDS.groundFloor,
    armedToolKeepsSelection: false,
    openPalette: vi.fn(),
  }
  return { context, before: structuredClone(session.getProject()) }
}

export const sofaLibraryItem: LibraryItem = {
  reference: { scope: 'user', contentHash: 'sofa-hash' },
  name: 'Sofa',
  kind: 'furniture',
  categories: [],
  eras: [],
  footprint: { width: 800, depth: 900 },
  height: 750,
}

export function sofaPiece(id: string) {
  return createFurnitureInstance({
    id,
    assetRef: sofaLibraryItem.reference,
    position: { x: 1000, y: 1000 },
    footprint: sofaLibraryItem.footprint,
  })
}

export function commandById(id: string) {
  const command = createEditorCommands().find((entry) => entry.id === id)
  if (!command) {
    throw new Error(`No command with id "${id}"`)
  }
  return command
}
