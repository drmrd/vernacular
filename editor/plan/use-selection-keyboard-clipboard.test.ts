import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import { createClipboardStore } from '../../bridge'
import {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  WALL_NODE_PREFIX,
  serializeClipboard,
  type ClipboardSnapshot,
} from '../../core'
import { NOTHING_TO_PASTE_NOTICE } from './clipboard-test-support'
import {
  buildEditorWithoutFloor,
  buildEditorWithSelectedWallDoorAndDimension,
  buildEditorWithSelectedWall,
  firstWall,
  mountSelectionKeyboard,
  pressKey,
  refuseSystemClipboardReads,
  settlePendingPaste,
  type Editor,
} from './selection-keyboard-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'clipboard')
})

function wallsOf(editor: Editor): ReturnType<typeof firstWall>[] {
  return editor.session.getProject().floors[0]!.walls
}

function copiedWall(editor: Editor): ClipboardSnapshot {
  return {
    walls: [firstWall(editor)],
    openings: [],
    dimensions: [],
    source: { schemaVersion: CURRENT_SCHEMA_VERSION, schemaRevision: CURRENT_SCHEMA_REVISION },
  }
}

function stubSystemClipboard(text: string) {
  const standIn = { writeText: vi.fn(async () => undefined), readText: vi.fn(async () => text) }
  Object.defineProperty(navigator, 'clipboard', { value: standIn, configurable: true })
  return standIn
}

describe('copying a selection with the clipboard keys', () => {
  it.each([
    { name: 'Ctrl with c', key: 'c', modifiers: { ctrlKey: true } },
    { name: 'Meta with c', key: 'c', modifiers: { metaKey: true } },
    { name: 'Ctrl with an uppercase C', key: 'C', modifiers: { ctrlKey: true } },
  ])('$name stores the wall and changes nothing else', ({ key, modifiers }) => {
    const editor = buildEditorWithSelectedWall()
    const { clipboard } = mountSelectionKeyboard(editor)
    const project = editor.session.getProject()
    const selected = editor.selection.getSelectedIds()
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    const event = pressKey(key, modifiers)

    expect(clipboard.read()).toEqual(copiedWall(editor))
    expect(editor.session.getProject()).toEqual(project)
    expect(editor.selection.getSelectedIds()).toEqual(selected)
    expect(dispatch).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(true)
  })

  it('writes nothing to the clipboard store when nothing is selected', () => {
    const editor = buildEditorWithSelectedWall()
    editor.selection.clear()
    const { clipboard } = mountSelectionKeyboard(editor)

    pressKey('c', { ctrlKey: true })

    expect(clipboard.read()).toBeUndefined()
  })

  it('writes nothing and throws nothing when the project has no floor', () => {
    const editor = buildEditorWithoutFloor()
    const { clipboard } = mountSelectionKeyboard(editor, { activeFloorId: null })
    const failures: ErrorEvent[] = []
    const record = (failure: ErrorEvent) => failures.push(failure)
    window.addEventListener('error', record)

    pressKey('c', { ctrlKey: true })
    window.removeEventListener('error', record)

    expect(clipboard.read()).toBeUndefined()
    expect(failures).toEqual([])
  })
})

describe('cutting a selection with the clipboard keys', () => {
  it('moves the wall to the clipboard store in one undo step', () => {
    const editor = buildEditorWithSelectedWall()
    const { clipboard } = mountSelectionKeyboard(editor)
    const wall = firstWall(editor)
    const snapshot = copiedWall(editor)
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    const event = pressKey('x', { ctrlKey: true })

    expect(event.defaultPrevented).toBe(true)
    expect(clipboard.read()).toEqual(snapshot)
    expect(wallsOf(editor)).toHaveLength(0)
    expect(editor.selection.getSelectedIds().size).toBe(0)
    expect(dispatch).toHaveBeenCalledTimes(1)
    editor.session.undo()
    expect(wallsOf(editor)).toEqual([wall])
  })

  it('writes nothing and dispatches nothing when nothing is selected', () => {
    const editor = buildEditorWithSelectedWall()
    editor.selection.clear()
    const { clipboard } = mountSelectionKeyboard(editor)
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    pressKey('x', { ctrlKey: true })

    expect(clipboard.read()).toBeUndefined()
    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('pasting from the clipboard keys', () => {
  it('adds a copy offset by (300, 300) and selects only the copy', async () => {
    const editor = buildEditorWithSelectedWall()
    mountSelectionKeyboard(editor)
    const original = firstWall(editor)
    pressKey('c', { ctrlKey: true })

    const event = pressKey('v', { ctrlKey: true })

    expect(event.defaultPrevented).toBe(true)
    await vi.waitFor(() => expect(wallsOf(editor)).toHaveLength(2))
    const copy = wallsOf(editor).find((wall) => wall.id !== original.id)!
    expect(copy.start).toEqual({ x: 300, y: 300 })
    expect(copy.end).toEqual({ x: 800, y: 300 })
    expect(editor.selection.getSelectedIds()).toEqual(new Set([WALL_NODE_PREFIX + copy.id]))
  })

  it('selects the pasted opening and the pasted dimension, not the originals', async () => {
    const editor = buildEditorWithSelectedWallDoorAndDimension()
    mountSelectionKeyboard(editor)
    pressKey('c', { ctrlKey: true })

    pressKey('v', { ctrlKey: true })

    const floor = () => editor.session.getProject().floors[0]!
    await vi.waitFor(() => expect(floor().openings).toHaveLength(2))
    const opening = floor().openings.find((item) => item.id !== 'door-1')!
    const dimension = floor().dimensions.find((item) => item.id !== 'dimension-1')!
    const copiedWall = wallsOf(editor).find((wall) => wall.id !== firstWall(editor).id)!
    expect(editor.selection.getSelectedElements()).toEqual([
      { kind: 'wall', id: copiedWall.id },
      { kind: 'opening', id: opening.id },
      { kind: 'dimension', id: dimension.id },
    ])
  })

  it.each([
    { system: 'no system clipboard', given: () => {} },
    { system: 'an empty system clipboard', given: () => void stubSystemClipboard('') },
    { system: 'other text there', given: () => void stubSystemClipboard('a shopping list') },
    { system: 'a system clipboard that refuses', given: refuseSystemClipboardReads },
  ])(
    'dispatches nothing and says why when the clipboard store is empty, with $system',
    async ({ given }) => {
      const editor = buildEditorWithSelectedWall()
      const show = vi.fn()
      mountSelectionKeyboard(editor, { show })
      const dispatch = vi.spyOn(editor.session, 'dispatch')
      given()

      pressKey('v', { ctrlKey: true })
      await settlePendingPaste()

      expect(dispatch).not.toHaveBeenCalled()
      expect(show).toHaveBeenCalledWith(
        expect.objectContaining({ notice: NOTHING_TO_PASTE_NOTICE }),
      )
    },
  )

  it.each(['c', 'x', 'v'])('%s without Ctrl or Meta is no clipboard shortcut', async (key) => {
    const editor = buildEditorWithSelectedWall()
    const clipboard = createClipboardStore()
    const stored = copiedWall(editor)
    clipboard.write(stored)
    mountSelectionKeyboard(editor, { clipboard })
    const dispatch = vi.spyOn(editor.session, 'dispatch')

    pressKey(key)
    await settlePendingPaste()

    expect(clipboard.read()).toBe(stored)
    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('the system clipboard', () => {
  it('receives the serialized snapshot of a copy', () => {
    const editor = buildEditorWithSelectedWall()
    const { clipboard } = mountSelectionKeyboard(editor)
    const system = stubSystemClipboard('')

    pressKey('c', { ctrlKey: true })

    expect(system.writeText).toHaveBeenCalledWith(serializeClipboard(clipboard.read()!))
  })

  it('is read in preference to the clipboard store by a paste', async () => {
    const editor = buildEditorWithSelectedWall()
    const original = firstWall(editor)
    const fromStore = { ...original, id: 'from-store', start: { x: 0, y: 2000 } }
    const fromSystem = { ...original, id: 'from-system', start: { x: 0, y: 1000 } }
    const clipboard = createClipboardStore()
    clipboard.write({ walls: [fromStore], openings: [], dimensions: [] })
    mountSelectionKeyboard(editor, { clipboard })
    stubSystemClipboard(serializeClipboard({ walls: [fromSystem], openings: [], dimensions: [] }))

    const event = pressKey('v', { ctrlKey: true })

    expect(event.defaultPrevented).toBe(true)
    await vi.waitFor(() => expect(wallsOf(editor)).toHaveLength(2))
    const copy = wallsOf(editor).find((wall) => wall.id !== original.id)!
    expect(copy.start).toEqual({ x: 300, y: 1300 })
  })
})
