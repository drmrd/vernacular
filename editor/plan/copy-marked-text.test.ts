import { afterEach, describe, expect, it, vi } from 'vitest'
import { createClipboardStore } from '../../bridge'
import {
  buildEditorWithSelectedWall,
  firstWall,
  keyContextOf,
  restoreSystemClipboard,
  stubSystemClipboard,
  type Editor,
} from './selection-keyboard-test-support'
import { buildEditorOfTwoStories } from './clipboard-test-support'
import { handleSelectionKey, type SelectionKeyContext } from './selection-key-actions'

const PANEL_TEXT = 'Invented cottage, north room'

interface Pressed {
  /** The element that has the key; the body of the page when left out. */
  target?: HTMLElement
}

afterEach(() => {
  vi.restoreAllMocks()
  restoreSystemClipboard()
  window.getSelection()?.removeAllRanges()
  document.body.replaceChildren()
})

function addToPage(html: string): HTMLElement {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.appendChild(host)
  return host.firstElementChild as HTMLElement
}

function mark(element: HTMLElement): void {
  window.getSelection()!.selectAllChildren(element)
  expect(window.getSelection()!.toString()).not.toBe('')
}

/** Marks as a drag of the mouse does, from a text node and not from the element around it. */
function markFromTextNode(element: HTMLElement): void {
  const node = element.firstChild as Text
  window.getSelection()!.setBaseAndExtent(node, 0, node, node.length)
  expect(window.getSelection()!.anchorNode).toBe(node)
  expect(window.getSelection()!.toString()).not.toBe('')
}

function markPanelText(): void {
  mark(addToPage(`<p>${PANEL_TEXT}</p>`))
}

/** Presses Ctrl plus `key` on an element of the page, which the plan hears as the window would. */
function pressFrom(
  editor: Editor,
  key: string,
  { target = document.body, ...overrides }: Partial<SelectionKeyContext> & Pressed = {},
) {
  const clipboard = overrides.clipboard ?? createClipboardStore()
  const context = keyContextOf(editor, { ...overrides, clipboard })
  target.addEventListener('keydown', (event) => handleSelectionKey(event, context), { once: true })
  const event = new KeyboardEvent('keydown', {
    key,
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
  })
  target.dispatchEvent(event)
  return { event, clipboard }
}

function editorWithEmptySelection(): Editor {
  const editor = buildEditorWithSelectedWall()
  editor.selection.clear()
  return editor
}

const SELECTIONS: readonly (readonly [string, () => Editor])[] = [
  ['a wall selected', buildEditorWithSelectedWall],
  ['nothing selected', editorWithEmptySelection],
  ['a room selected', () => buildEditorOfTwoStories('room:record:parlor')],
]

describe('Mod+C while text in a panel is marked', () => {
  it.each(SELECTIONS)('is left to the browser with %s', (_selected, build) => {
    const editor = build()
    const system = stubSystemClipboard()
    const showRefusal = vi.fn()
    markPanelText()

    const { event, clipboard } = pressFrom(editor, 'c', { showRefusal })

    expect(event.defaultPrevented).toBe(false)
    expect(clipboard.read()).toBeUndefined()
    expect(system.writeText).not.toHaveBeenCalled()
    expect(showRefusal).not.toHaveBeenCalled()
  })
})

const NOTHING_MARKED: readonly (readonly [string, () => void])[] = [
  ['no text is marked', () => {}],
  ['only a space is marked', () => window.getSelection()!.selectAllChildren(addToPage('<p> </p>'))],
  [
    'only a line end is marked',
    () => window.getSelection()!.selectAllChildren(addToPage('<p>\n</p>')),
  ],
  [
    'the only marked text is inside an editable region',
    () => mark(addToPage(`<div contenteditable="true">${PANEL_TEXT}</div>`)),
  ],
  [
    'the marking starts in a text node of an editable region',
    () => markFromTextNode(addToPage(`<div contenteditable="true">${PANEL_TEXT}</div>`)),
  ],
]

describe('Mod+C while no text outside a field is marked', () => {
  it.each(NOTHING_MARKED)('copies the wall when %s', (_marked, arrange) => {
    const editor = buildEditorWithSelectedWall()
    arrange()

    const { event, clipboard } = pressFrom(editor, 'c')

    expect(event.defaultPrevented).toBe(true)
    expect(clipboard.read()?.walls).toEqual([firstWall(editor)])
  })
})

describe('a clipboard key that the plan keeps while text is marked', () => {
  it('copies the wall from a focused entry of the plan list', () => {
    const editor = buildEditorWithSelectedWall()
    const entry = addToPage('<div role="option" tabindex="0">Wall 1</div>')
    markPanelText()
    entry.focus()

    const { event, clipboard } = pressFrom(editor, 'c', { target: entry })

    expect(event.defaultPrevented).toBe(true)
    expect(clipboard.read()?.walls).toEqual([firstWall(editor)])
  })

  it('cuts and pastes on the plan', async () => {
    const editor = buildEditorWithSelectedWall()
    const walls = () => editor.session.getProject().floors[0]!.walls
    markPanelText()

    const { clipboard } = pressFrom(editor, 'x')

    expect(walls()).toHaveLength(0)
    const paste = pressFrom(editor, 'v', { clipboard })
    expect(paste.event.defaultPrevented).toBe(true)
    await vi.waitFor(() => expect(walls()).toHaveLength(1))
  })
})

function focusedList(): HTMLElement {
  const list = addToPage('<select><option>Single door</option></select>')
  list.focus()
  return list
}

describe('Mod+C from a focused list', () => {
  it('copies the wall while no text is marked', () => {
    const editor = buildEditorWithSelectedWall()

    const { event, clipboard } = pressFrom(editor, 'c', { target: focusedList() })

    expect(event.defaultPrevented).toBe(true)
    expect(clipboard.read()?.walls).toEqual([firstWall(editor)])
  })

  it('is left to the browser while panel text is marked', () => {
    const editor = buildEditorWithSelectedWall()
    const list = focusedList()
    markPanelText()

    const { event, clipboard } = pressFrom(editor, 'c', { target: list })

    expect(event.defaultPrevented).toBe(false)
    expect(clipboard.read()).toBeUndefined()
  })
})

/**
 * Chromium and Firefox still answer with the text marked in a field after the focus has left it,
 * as a collapsed selection that does not lead to the field. jsdom does not, so the answer is set.
 */
function answerWithMarkingLeftInAField(anchorNode: Node | null): void {
  const selection = { isCollapsed: true, toString: () => '12', anchorNode }
  vi.spyOn(window, 'getSelection').mockReturnValue(selection as unknown as Selection)
}

const LEFT_IN_A_FIELD: readonly (readonly [string, () => Node | null])[] = [
  ['names the element around the field', () => addToPage('<div><input value="12"></div>')],
  ['names no node', () => null],
]

describe('Mod+C after the focus has left a field with marked text', () => {
  it.each(LEFT_IN_A_FIELD)('copies the wall when the selection %s', (_names, anchorNode) => {
    const editor = buildEditorWithSelectedWall()
    answerWithMarkingLeftInAField(anchorNode())

    const { event, clipboard } = pressFrom(editor, 'c')

    expect(event.defaultPrevented).toBe(true)
    expect(clipboard.read()?.walls).toEqual([firstWall(editor)])
  })
})

describe('Mod+C on a page that gives no selection', () => {
  it('copies the wall', () => {
    const editor = buildEditorWithSelectedWall()
    vi.spyOn(window, 'getSelection').mockReturnValue(null)

    const { event, clipboard } = pressFrom(editor, 'c')

    expect(event.defaultPrevented).toBe(true)
    expect(clipboard.read()?.walls).toEqual([firstWall(editor)])
  })
})
