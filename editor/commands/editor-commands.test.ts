import { describe, it, expect, vi } from 'vitest'
import { createEditorCommands } from './editor-commands'
import type { CommandContext } from './command'
import { createSelectionStore } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import {
  addFloor,
  addWall,
  createEmptyProject,
  createFurnitureInstance,
  placeFurniture,
  type LibraryItem,
} from '../../core'
import { handleFurnitureKey } from '../plan/authoring-tool-handlers'
import { elementRefOf } from '../../core/elements/element-ref-test-support'

const WALL_NODE_ID_PREFIX = 'wall:'

const sofa: LibraryItem = {
  reference: { scope: 'user', contentHash: 'sofa-hash' },
  name: 'Sofa',
  kind: 'furniture',
  categories: [],
  eras: [],
  footprint: { width: 800, depth: 900 },
  height: 750,
}

function buildContext(): {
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
    activeFloorId: floorId,
    openPalette,
  }

  return { context, floorId, wallId, openPalette }
}

function sofaPiece(id: string) {
  return createFurnitureInstance({
    id,
    assetRef: { scope: 'user', contentHash: 'sofa-hash' },
    position: { x: 1000, y: 1000 },
    footprint: { width: 800, depth: 900 },
  })
}

function commandById(id: string) {
  const command = createEditorCommands().find((entry) => entry.id === id)
  if (!command) {
    throw new Error(`No command with id "${id}"`)
  }
  return command
}

describe('createEditorCommands', () => {
  it('enables undo only once there is a dispatched command and reverts a wall when run', () => {
    const session = createEditorSession(
      createEmptyProject({
        name: 'Test',
        units: 'metric',
        period: 'modern',
        appVersion: '0.0.0',
      }),
    )
    const selection = createSelectionStore()
    const undo = commandById('undo')

    const freshContext: CommandContext = {
      session,
      selection,
      graph: session.getSceneGraph(),
      activeFloorId: null,
      openPalette: vi.fn(),
    }
    expect(undo.isEnabled(freshContext)).toBe(false)

    session.dispatch(addFloor('Ground'))
    const floorId = session.getProject().floors[0]!.id
    session.dispatch(addWall(floorId, { x: 0, y: 0 }, { x: 500, y: 0 }))

    const context: CommandContext = {
      session,
      selection,
      graph: session.getSceneGraph(),
      activeFloorId: floorId,
      openPalette: vi.fn(),
    }
    expect(undo.isEnabled(context)).toBe(true)
    expect(session.getSceneGraph().walls).toHaveLength(1)

    undo.run(context)

    expect(session.getSceneGraph().walls).toHaveLength(0)
  })

  it('enables redo after an undo and re-adds the wall when run', () => {
    const { context } = buildContext()
    const undo = commandById('undo')
    const redo = commandById('redo')

    undo.run(context)
    expect(context.session.getSceneGraph().walls).toHaveLength(0)
    expect(redo.isEnabled(context)).toBe(true)

    redo.run(context)

    expect(context.session.getSceneGraph().walls).toHaveLength(1)
  })

  it('enables delete-selection only with a selection and removes the wall while clearing the selection', () => {
    const { context, wallId } = buildContext()
    const deleteSelection = commandById('delete-selection')

    expect(deleteSelection.isEnabled(context)).toBe(false)

    context.selection.select(elementRefOf(WALL_NODE_ID_PREFIX + wallId))
    expect(deleteSelection.isEnabled(context)).toBe(true)

    deleteSelection.run(context)

    expect(context.session.getSceneGraph().walls).toHaveLength(0)
    expect(context.selection.getSelectedIds().size).toBe(0)
  })

  it('removes a selected furniture piece, which the selection holds under its element key', () => {
    const { context, floorId } = buildContext()
    const furniture = createFurnitureInstance({
      assetRef: { scope: 'user', contentHash: 'sofa-hash' },
      position: { x: 1000, y: 1000 },
      footprint: { width: 800, depth: 900 },
    })
    context.session.dispatch(placeFurniture(floorId, furniture))
    context.selection.select(elementRefOf(`furniture:${furniture.id}`))

    const deleteSelection = commandById('delete-selection')
    expect(deleteSelection.isEnabled(context)).toBe(true)

    deleteSelection.run(context)

    expect(context.session.getProject().floors[0]!.furniture).toHaveLength(0)
    expect(context.selection.getSelectedIds().size).toBe(0)
  })

  it('removes a selected furniture piece and a selected wall together', () => {
    const { context, floorId, wallId } = buildContext()
    const furniture = sofaPiece('f1')
    context.session.dispatch(placeFurniture(floorId, furniture))
    context.selection.setSelection(['furniture:f1', WALL_NODE_ID_PREFIX + wallId].map(elementRefOf))

    commandById('delete-selection').run(context)

    expect(context.session.getProject().floors[0]!.furniture).toHaveLength(0)
    expect(context.session.getSceneGraph().walls).toHaveLength(0)
    expect(context.selection.getSelectedIds().size).toBe(0)
  })

  it('keeps a furniture piece when the selected element is of another kind with the same id', () => {
    const { context, floorId } = buildContext()
    const furniture = sofaPiece('f1')
    context.session.dispatch(placeFurniture(floorId, furniture))
    context.selection.select(elementRefOf('sofa:f1'))

    commandById('delete-selection').run(context)

    expect(context.session.getProject().floors[0]!.furniture).toHaveLength(1)
  })

  it('removes the furniture piece the place-furniture tool just dropped and selected', () => {
    const { context } = buildContext()
    handleFurnitureKey({
      session: context.session,
      selection: context.selection,
      activeFloorId: context.activeFloorId,
      candidate: { x: 1000, y: 1000 },
      setCandidate: vi.fn(),
      setAnnouncement: vi.fn(),
      event: new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }),
      armed: sofa,
      rotation: 0,
    })
    expect(context.session.getProject().floors[0]!.furniture).toHaveLength(1)

    commandById('delete-selection').run(context)

    expect(context.session.getProject().floors[0]!.furniture).toHaveLength(0)
  })

  it('clears the selection when deselect runs', () => {
    const { context, wallId } = buildContext()
    const deselect = commandById('deselect')

    context.selection.select(elementRefOf(WALL_NODE_ID_PREFIX + wallId))
    expect(context.selection.getSelectedIds().size).toBe(1)

    deselect.run(context)

    expect(context.selection.getSelectedIds().size).toBe(0)
  })

  it('invokes the injected palette opener when open-command-palette runs', () => {
    const { context, openPalette } = buildContext()
    const openCommandPalette = commandById('open-command-palette')

    openCommandPalette.run(context)

    expect(openPalette).toHaveBeenCalledTimes(1)
  })
})

describe('delete-selection with kinds that cannot be deleted yet', () => {
  it('dispatches nothing when the selection holds only kinds that cannot be deleted yet', () => {
    const { context } = buildContext()
    context.selection.setSelection(
      ['roof:r1', 'chimney:stack', 'porch:p1', 'stair:s1'].map(elementRefOf),
    )
    const dispatch = vi.spyOn(context.session, 'dispatch')

    commandById('delete-selection').run(context)

    expect(dispatch).not.toHaveBeenCalled()
  })
})
