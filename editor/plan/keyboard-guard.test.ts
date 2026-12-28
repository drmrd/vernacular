import { afterEach, describe, expect, it } from 'vitest'
import { isTextEntry, keyBelongsElsewhere, ownsKeystroke, type KeyPress } from './keyboard-guard'

const mounted: HTMLElement[] = []

function mount(html: string): HTMLElement {
  const host = document.createElement('div')
  host.innerHTML = html
  const element = host.firstElementChild as HTMLElement
  document.body.appendChild(host)
  mounted.push(host)
  return element
}

afterEach(() => {
  for (const host of mounted.splice(0)) {
    host.remove()
  }
})

describe('isTextEntry', () => {
  it('claims every field that swallows what is typed into it', () => {
    expect(isTextEntry(mount('<input />'))).toBe(true)
    expect(isTextEntry(mount('<textarea></textarea>'))).toBe(true)
    expect(isTextEntry(mount('<select><option>a</option></select>'))).toBe(true)
    expect(isTextEntry(mount('<div contenteditable="true">note</div>'))).toBe(true)
  })

  it('counts a radio and a checkbox as fields, so no editor shortcut runs from them', () => {
    expect(isTextEntry(mount('<input type="radio" />'))).toBe(true)
    expect(isTextEntry(mount('<input type="checkbox" />'))).toBe(true)
  })

  it('leaves the drawing surface, buttons, and other elements to the tools', () => {
    expect(isTextEntry(mount('<canvas></canvas>'))).toBe(false)
    expect(isTextEntry(mount('<div>plain</div>'))).toBe(false)
    expect(isTextEntry(mount('<button type="button">Draw wall</button>'))).toBe(false)
    expect(isTextEntry(null)).toBe(false)
  })
})

type Modifiers = Partial<Pick<KeyPress, 'altKey' | 'ctrlKey' | 'metaKey'>>

function pressOf(target: EventTarget | null, key: string, modifiers: Modifiers = {}): KeyPress {
  return { target, key, altKey: false, ctrlKey: false, metaKey: false, ...modifiers }
}

describe('ownsKeystroke', () => {
  it('gives a focused field every key, whatever was pressed', () => {
    const field = mount('<input />')

    expect(ownsKeystroke(pressOf(field, 'Escape'))).toBe(true)
    expect(ownsKeystroke(pressOf(field, 'ArrowRight'))).toBe(true)
    expect(ownsKeystroke(pressOf(field, 'Delete'))).toBe(true)
  })

  it('gives a focused radio the keys it answers to, so Backspace on it never deletes the selection', () => {
    const radio = mount('<input type="radio" />')

    expect(ownsKeystroke(pressOf(radio, 'Backspace'))).toBe(true)
    expect(ownsKeystroke(pressOf(radio, 'ArrowRight'))).toBe(true)
  })

  it.each(['radio', 'checkbox'])('leaves a focused %s the Escape key', (type) => {
    expect(ownsKeystroke(pressOf(mount(`<input type="${type}" />`), 'Escape'))).toBe(false)
  })

  it('gives a focused button only the keys it navigates with', () => {
    const chip = mount('<button type="button" role="radio">Draw wall</button>')

    expect(ownsKeystroke(pressOf(chip, 'ArrowRight'))).toBe(true)
    expect(ownsKeystroke(pressOf(chip, 'ArrowUp'))).toBe(true)
    expect(ownsKeystroke(pressOf(chip, 'Home'))).toBe(true)
  })

  it('leaves a focused button the editor-wide shortcuts it never handles', () => {
    const chip = mount('<button type="button" role="radio">Draw wall</button>')

    expect(ownsKeystroke(pressOf(chip, 'Escape'))).toBe(false)
    expect(ownsKeystroke(pressOf(chip, 'Delete'))).toBe(false)
    expect(ownsKeystroke(pressOf(chip, 'Backspace'))).toBe(false)
  })
})

const CTRL: Modifiers = { ctrlKey: true }
const CMD: Modifiers = { metaKey: true }

const PRESSES: readonly (readonly [name: string, key: string, modifiers?: Modifiers])[] = [
  ['Ctrl+Z', 'z', CTRL],
  ['Cmd+Z', 'z', CMD],
  ['Shift+Cmd+Z', 'Z', CMD],
  ['Ctrl+1', '1', CTRL],
  ['Ctrl+Alt+Z', 'z', { ctrlKey: true, altKey: true }],
  ['Z', 'z'],
  ['Space', ' '],
  ['Ctrl+Space', ' ', CTRL],
  ['Ctrl+Tab', 'Tab', CTRL],
  ['Enter', 'Enter'],
  ['Ctrl+Enter', 'Enter', CTRL],
  ['ArrowDown', 'ArrowDown'],
  ['Ctrl+ArrowDown', 'ArrowDown', CTRL],
  ['Home', 'Home'],
  ['End', 'End'],
  ['Backspace', 'Backspace'],
  ['Ctrl+Backspace', 'Backspace', CTRL],
  ['Cmd+Backspace', 'Backspace', CMD],
  ['Delete', 'Delete'],
  ['Ctrl+Delete', 'Delete', CTRL],
  ['Cmd+Delete', 'Delete', CMD],
  ['Escape', 'Escape'],
  ['Ctrl+Escape', 'Escape', CTRL],
  ['Cmd+Escape', 'Escape', CMD],
]

const EVERY_PRESS = PRESSES.map(([name]) => name)
const CHORDS = ['Ctrl+Z', 'Cmd+Z', 'Shift+Cmd+Z', 'Ctrl+1']
const ESCAPES = ['Escape', 'Ctrl+Escape', 'Cmd+Escape']
const ALL_BUT_CHORDS = EVERY_PRESS.filter((name) => !CHORDS.includes(name))
const ALL_BUT_CHORDS_AND_ESCAPE = ALL_BUT_CHORDS.filter((name) => !ESCAPES.includes(name))
const ROVING_KEYS = ['ArrowDown', 'Ctrl+ArrowDown', 'Home', 'End']

const CONTROLS: readonly (readonly [string, string, readonly string[]])[] = [
  ['a list', '<select><option>a</option></select>', ALL_BUT_CHORDS],
  ['a slider', '<input type="range" />', ALL_BUT_CHORDS],
  ['a checkbox', '<input type="checkbox" />', ALL_BUT_CHORDS_AND_ESCAPE],
  ['a radio button', '<input type="radio" />', ALL_BUT_CHORDS_AND_ESCAPE],
  ['a text field', '<input type="text" />', EVERY_PRESS],
  ['a number field', '<input type="number" />', EVERY_PRESS],
  ['a search field', '<input type="search" />', EVERY_PRESS],
  ['a date and time field', '<input type="datetime-local" />', EVERY_PRESS],
  ['a text area', '<textarea></textarea>', EVERY_PRESS],
  ['an editable region', '<div contenteditable="true">note</div>', EVERY_PRESS],
  ['a button', '<button type="button">Draw wall</button>', ROVING_KEYS],
]

function pressesOwnedBy(target: HTMLElement): string[] {
  return PRESSES.filter(([, key, modifiers]) => ownsKeystroke(pressOf(target, key, modifiers))).map(
    ([name]) => name,
  )
}

describe('the keys and chords that a focused control keeps from the editor', () => {
  it.each(CONTROLS)('are, for %s, these', (_control, html, owned) => {
    expect(pressesOwnedBy(mount(html))).toEqual(owned)
  })

  it('are none for the body of the page', () => {
    expect(pressesOwnedBy(document.body)).toEqual([])
  })
})

function belongsElsewhere(target: HTMLElement, key: string): boolean {
  let answer = false
  target.addEventListener('keydown', (event) => {
    answer = keyBelongsElsewhere(event)
  })
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  return answer
}

describe('keyBelongsElsewhere', () => {
  it.each(['radio', 'checkbox'])(
    'leaves a focused %s outside the tool options every key but Escape',
    (type) => {
      const control = mount(`<input type="${type}" />`)

      for (const key of [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Home',
        'End',
        ' ',
        'Enter',
        'Backspace',
      ]) {
        expect(belongsElsewhere(control, key)).toBe(true)
      }
      expect(belongsElsewhere(control, 'Escape')).toBe(false)
    },
  )

  it('leaves a text and a number field every key', () => {
    for (const field of [mount('<input />'), mount('<input type="number" />')]) {
      expect(belongsElsewhere(field, 'Enter')).toBe(true)
      expect(belongsElsewhere(field, 'Escape')).toBe(true)
      expect(belongsElsewhere(field, 'Backspace')).toBe(true)
    }
  })
})
