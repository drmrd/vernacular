import { createElement, type ReactNode } from 'react'
import { vi, type Mock } from 'vitest'
import { renderHook } from '@testing-library/react'
import { createClipboardStore, createSelectionStore, type ClipboardStore } from '../../bridge'
import { createEditorSession } from '../../session/testing'
import {
  BUILTIN_ELEMENT_KINDS,
  WALL_NODE_PREFIX,
  addDimension,
  addFloor,
  addWall,
  createEmptyProject,
  placeOpening,
  type ElementKindRegistry,
  type Wall,
} from '../../core'
import type { ToolId } from '../tools/active-tool-context'
import { ToolFeedbackContext, type ToolFeedbackValue } from '../tools/tool-feedback-context'
import type { CommandContext } from '../commands/command'
import { createEditorCommands } from '../commands/editor-commands'
import { useKeybindings } from '../commands/use-keybindings'
import { ElementKindsProvider } from './element-kinds-context'
import { useSelectionKeyboard } from './use-selection-keyboard'
import { handleSelectionKey, type SelectionKeyContext } from './selection-key-actions'
import { inertToolFeedbackValue } from './tool-feedback-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'

export interface Editor {
  session: ReturnType<typeof createEditorSession>
  selection: ReturnType<typeof createSelectionStore>
  floorId: string
}

function buildEmptyEditor(): Editor {
  const session = createEditorSession(
    createEmptyProject({ name: 'Test', units: 'metric', period: 'modern', appVersion: '0.0.0' }),
  )
  return { session, selection: createSelectionStore(), floorId: '' }
}

export function buildEditorWithSelectedWall(): Editor {
  const editor = buildEmptyEditor()
  const { session, selection } = editor
  session.dispatch(addFloor('Ground'))
  const floorId = session.getProject().floors[0]!.id
  session.dispatch(addWall(floorId, { x: 0, y: 0 }, { x: 500, y: 0 }))
  const wallId = session.getProject().floors[0]!.walls[0]!.id
  selection.select(elementRefOf(WALL_NODE_PREFIX + wallId))
  return { session, selection, floorId }
}

/** A wall with a door in it and a dimension, all three selected. */
export function buildEditorWithSelectedWallDoorAndDimension(): Editor {
  const editor = buildEditorWithSelectedWall()
  const { session, selection, floorId } = editor
  const wallId = firstWall(editor).id
  session.dispatch(
    placeOpening(floorId, {
      id: 'door-1',
      type: 'single-swing-door',
      hostWallId: wallId,
      position: 250,
      width: 400,
      height: 2100,
      sillHeight: 0,
      orientation: { hinge: 'start', facing: 'positive' },
    }),
  )
  session.dispatch(
    addDimension(floorId, {
      id: 'dimension-1',
      start: { x: 0, y: 0 },
      end: { x: 500, y: 0 },
      offset: 200,
    }),
  )
  selection.setSelection(
    [WALL_NODE_PREFIX + wallId, 'opening:door-1', 'dimension:dimension-1'].map(elementRefOf),
  )
  return editor
}

/** A project with no floor, and a selection that names a wall that cannot exist. */
export function buildEditorWithoutFloor(): Editor {
  const editor = buildEmptyEditor()
  editor.selection.select(elementRefOf(WALL_NODE_PREFIX + 'missing'))
  return editor
}

/** The first wall of the first floor, as the document holds it now. */
export function firstWall(editor: Editor): Wall {
  return editor.session.getProject().floors[0]!.walls[0]!
}

// Mounts the two window listeners that both used to claim Delete: the global
// keybinding layer the shell installs and the plan's selection keyboard.
export function mountKeyboardOwners({ session, selection, floorId }: Editor): void {
  const context: CommandContext = {
    session,
    selection,
    graph: session.getSceneGraph(),
    kinds: BUILTIN_ELEMENT_KINDS,
    activeFloorId: floorId,
    armedToolKeepsSelection: false,
    openPalette: vi.fn(),
  }
  const commands = createEditorCommands()
  const clipboard = createClipboardStore()
  renderHook(() => {
    useKeybindings(commands, context)
    useSelectionKeyboard({
      session,
      selection,
      clipboard,
      tool: 'select',
      activeFloorId: floorId,
    })
  })
}

export interface KeyboardMountOptions {
  tool?: ToolId
  /** `null` mounts the hook before any floor is active; left out, the editor's floor is active. */
  activeFloorId?: string | null
  clipboard?: ClipboardStore
  /** The registry the hook reads; left out, no provider is mounted and the built-in registry applies. */
  kinds?: ElementKindRegistry
  /** Receives what the hook shows over the plan; left out, it is shown nowhere. */
  show?: ToolFeedbackValue['show']
}

interface KeyboardProps {
  tool: ToolId
}

function providersOf({ kinds, show }: KeyboardMountOptions) {
  return ({ children }: { children: ReactNode }): ReactNode => {
    const value = show === undefined ? null : { ...inertToolFeedbackValue({}), show }
    const shown = createElement(ToolFeedbackContext.Provider, { value }, children)
    return kinds === undefined
      ? shown
      : createElement(ElementKindsProvider, { value: kinds }, shown)
  }
}

// Mounts only the plan's selection keyboard, the owner of the arrow-key nudge
// and the clipboard keys.
export function mountSelectionKeyboard(editor: Editor, options: KeyboardMountOptions = {}) {
  const { session, selection } = editor
  const clipboard = options.clipboard ?? createClipboardStore()
  const activeFloorId = options.activeFloorId === undefined ? editor.floorId : options.activeFloorId
  const mounted = renderHook(
    ({ tool }: KeyboardProps) =>
      useSelectionKeyboard({
        session,
        selection,
        clipboard,
        tool,
        activeFloorId,
      }),
    {
      initialProps: { tool: options.tool ?? 'select' },
      wrapper: providersOf(options),
    },
  )
  return { clipboard, rerender: mounted.rerender, unmount: mounted.unmount }
}

/**
 * A context for `handleSelectionKey`: the editor's session, selection, and floor, a new clipboard
 * store, and the built-in element kinds.
 */
export function keyContextOf(
  editor: Editor,
  overrides: Partial<SelectionKeyContext> = {},
): SelectionKeyContext {
  return {
    session: editor.session,
    selection: editor.selection,
    clipboard: createClipboardStore(),
    activeFloorId: editor.floorId,
    kinds: BUILTIN_ELEMENT_KINDS,
    ...overrides,
  }
}

/** Presses Ctrl plus `key` through `handleSelectionKey` on a new (or the overriding) clipboard. */
export function pressOn(editor: Editor, key: string, overrides: Partial<SelectionKeyContext> = {}) {
  const clipboard = overrides.clipboard ?? createClipboardStore()
  const context = keyContextOf(editor, { ...overrides, clipboard })
  const event = new KeyboardEvent('keydown', { key, ctrlKey: true, cancelable: true })
  handleSelectionKey(event, context)
  return { event, clipboard, context }
}

export interface KeyModifiers {
  ctrlKey?: boolean
  metaKey?: boolean
  shiftKey?: boolean
}

/** Dispatches a cancelable keydown on the window and returns it, so a case can read `defaultPrevented`. */
export function pressKey(key: string, modifiers: KeyModifiers = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, cancelable: true, ...modifiers })
  window.dispatchEvent(event)
  return event
}

/** Lets the asynchronous clipboard read of a paste settle, for a case that expects nothing to happen. */
export async function settlePendingPaste(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0))
}

export interface SystemClipboardStandIn {
  writeText: Mock<() => Promise<undefined>>
  readText: Mock<() => Promise<string>>
}

/** Replaces the system clipboard with a recording stand-in; pair it with `restoreSystemClipboard`. */
export function stubSystemClipboard(): SystemClipboardStandIn {
  const standIn = { writeText: vi.fn(async () => undefined), readText: vi.fn(async () => '') }
  Object.defineProperty(navigator, 'clipboard', { value: standIn, configurable: true })
  return standIn
}

export function restoreSystemClipboard(): void {
  Reflect.deleteProperty(navigator, 'clipboard')
}

/**
 * A system clipboard that takes a write and refuses every read, as a browser without the permission
 * does. `userEvent` installs a clipboard of its own, so call this after its last call, and pair it
 * with `restoreSystemClipboard`.
 */
export function refuseSystemClipboardReads(): void {
  const refuse = () => Promise.reject(new Error('The browser refused to read the clipboard'))
  const standIn = { writeText: async () => undefined, read: refuse, readText: refuse }
  Object.defineProperty(navigator, 'clipboard', { value: standIn, configurable: true })
}
