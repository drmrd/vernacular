import { describe, it, expect, vi } from 'vitest'
import type { CommandContext } from './command'
import { createSelectionStore } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import {
  BUILTIN_ELEMENT_KINDS,
  WALL_NODE_PREFIX,
  addFloor,
  addWall,
  createEmptyProject,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { buildContext, commandById } from './editor-commands-test-support'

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
      kinds: BUILTIN_ELEMENT_KINDS,
      activeFloorId: null,
      armedToolKeepsSelection: false,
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
      kinds: BUILTIN_ELEMENT_KINDS,
      activeFloorId: floorId,
      armedToolKeepsSelection: false,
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

  it('clears the selection when deselect runs', () => {
    const { context, wallId } = buildContext()
    const deselect = commandById('deselect')

    context.selection.select(elementRefOf(WALL_NODE_PREFIX + wallId))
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
