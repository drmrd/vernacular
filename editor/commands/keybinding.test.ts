import { describe, it, expect } from 'vitest'
import { parseKeybinding, eventToKeystroke, formatKeybinding, keystrokesMatch } from './keybinding'

describe('formatKeybinding', () => {
  it('prints a chord in the glyphs a Mac keyboard is labelled with', () => {
    expect(formatKeybinding('Mod+Shift+Z', true)).toBe('⌘⇧Z')
    expect(formatKeybinding('Mod+K', true)).toBe('⌘K')
  })

  it('spells the modifiers out on every other platform', () => {
    expect(formatKeybinding('Mod+Shift+Z', false)).toBe('Ctrl+Shift+Z')
    expect(formatKeybinding('Mod+K', false)).toBe('Ctrl+K')
  })

  it('leaves an unmodified key reading as it does on the key itself', () => {
    expect(formatKeybinding('Delete', false)).toBe('Delete')
    expect(formatKeybinding('Escape', true)).toBe('Escape')
    expect(formatKeybinding('1', true)).toBe('1')
  })
})

describe('keybinding', () => {
  it('parses a modifier chord into a normalized keystroke', () => {
    expect(parseKeybinding('Mod+Shift+Z')).toEqual({
      key: 'z',
      mod: true,
      shift: true,
      alt: false,
      nonModControl: false,
    })
    expect(parseKeybinding('Delete')).toEqual({
      key: 'delete',
      mod: false,
      shift: false,
      alt: false,
      nonModControl: false,
    })
  })

  it('reads Mod as Cmd on mac and Ctrl elsewhere', () => {
    const meta = { key: 'z', metaKey: true, ctrlKey: false, altKey: false, shiftKey: false }
    const ctrl = { key: 'z', metaKey: false, ctrlKey: true, altKey: false, shiftKey: false }
    const base = { key: 'z', shift: false, alt: false }
    expect(eventToKeystroke(meta, true)).toEqual({ ...base, mod: true, nonModControl: false })
    expect(eventToKeystroke(ctrl, true)).toEqual({ ...base, mod: false, nonModControl: true })
    expect(eventToKeystroke(ctrl, false)).toEqual({ ...base, mod: true, nonModControl: false })
    expect(eventToKeystroke(meta, false)).toEqual({ ...base, mod: false, nonModControl: true })
  })

  it('matches a parsed binding against an event keystroke', () => {
    const binding = parseKeybinding('Mod+Z')
    const event = eventToKeystroke(
      { key: 'Z', metaKey: false, ctrlKey: true, altKey: false, shiftKey: false },
      false,
    )
    expect(keystrokesMatch(binding, event)).toBe(true)
  })
})

describe('a binding with no modifier', () => {
  const bare = parseKeybinding('T')
  const noModifiers = {
    key: 't',
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
  }

  it('matches the bare key on either platform', () => {
    expect(keystrokesMatch(bare, eventToKeystroke(noModifiers, true))).toBe(true)
    expect(keystrokesMatch(bare, eventToKeystroke(noModifiers, false))).toBe(true)
  })

  it('does not match the key with Alt held', () => {
    const withAlt = { ...noModifiers, altKey: true }

    expect(keystrokesMatch(bare, eventToKeystroke(withAlt, true))).toBe(false)
    expect(keystrokesMatch(bare, eventToKeystroke(withAlt, false))).toBe(false)
  })

  it('does not match the key with the platform control key held, Ctrl on a Mac', () => {
    const withCtrl = { ...noModifiers, ctrlKey: true }

    expect(keystrokesMatch(bare, eventToKeystroke(withCtrl, true))).toBe(false)
  })

  it('does not match the key with the platform control key held, Meta elsewhere', () => {
    const withMeta = { ...noModifiers, metaKey: true }

    expect(keystrokesMatch(bare, eventToKeystroke(withMeta, false))).toBe(false)
  })

  it('still lets a Mod binding match once Alt is not held', () => {
    const undo = parseKeybinding('Mod+Z')
    const ctrlZ = { ...noModifiers, key: 'z', ctrlKey: true }

    expect(keystrokesMatch(undo, eventToKeystroke(ctrlZ, false))).toBe(true)
  })
})
