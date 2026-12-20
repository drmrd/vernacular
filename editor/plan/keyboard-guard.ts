import { useEffect, useRef } from 'react'
import { isActivationPressAlreadyHandled } from './activation-keys'

// Fields that swallow whatever is typed into them: editing a name, a thickness,
// or an angle, and choosing from a menu, all belong to the control rather than to
// a tool shortcut.
const TEXT_ENTRY_TAGS: ReadonlySet<string> = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

// The keys a focused button answers to itself. The tool rail and the tools panel
// are radiogroups built from buttons, so the arrows and Home/End rove between
// options; every other key passes through to the editor.
const CONTROL_NAVIGATION_KEYS: ReadonlySet<string> = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
])

// isContentEditable covers a keystroke anywhere inside an editable region, but
// jsdom leaves the property undefined, which made the earlier guard answer
// undefined instead of false. Reading the attribute off the nearest editable
// ancestor gives the same answer under the test environment and the browser alike.
const EDITABLE_SELECTOR = '[contenteditable]:not([contenteditable="false"])'

function isEditableRegion(element: HTMLElement): boolean {
  return element.isContentEditable === true || element.closest(EDITABLE_SELECTOR) !== null
}

/**
 * True when the keystroke landed in a field that consumes everything typed into
 * it, so no tool shortcut hijacks a name, a thickness, or an angle being edited.
 * Buttons are deliberately absent: a focused button consumes only the keys it
 * navigates with, which is what `ownsKeystroke` answers.
 */
export function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  return TEXT_ENTRY_TAGS.has(target.tagName) || isEditableRegion(target)
}

/**
 * The editor's keyboard guard: true when the focused control owns this particular
 * keystroke, so every window-level shortcut can leave it alone. A field owns every
 * key; a button owns only the arrows and Home/End it roves with, which keeps
 * Escape, Delete, and the rest alive while a tool chip still holds focus after a
 * click.
 */
export function ownsKeystroke(target: EventTarget | null, key: string): boolean {
  if (isTextEntry(target)) {
    return true
  }
  return (
    target instanceof HTMLElement && target.tagName === 'BUTTON' && CONTROL_NAVIGATION_KEYS.has(key)
  )
}

// The accessible name of the tools panel radiogroup, whose checked chip is the armed tool.
const TOOLS_RADIOGROUP_LABEL = 'Tools'

function isArmedToolChip(button: HTMLElement): boolean {
  return (
    button.getAttribute('role') === 'radio' &&
    button.getAttribute('aria-checked') === 'true' &&
    button.closest('[role="radiogroup"]')?.getAttribute('aria-label') === TOOLS_RADIOGROUP_LABEL
  )
}

/**
 * True when Enter landed on a focused button that activates on it, except the chip
 * of the armed tool, which keeps Enter for the tool (ADR-0115, ADR-0155). Every
 * other focused button owns Enter, so a tool never drops a vertex or places an
 * opening on the press that clicks the button. A checked radio in any other group,
 * such as the Edit layer group, is an ordinary button.
 */
export function buttonOwnsEnter(target: EventTarget | null, key: string): boolean {
  if (key !== 'Enter' || !(target instanceof HTMLElement) || target.tagName !== 'BUTTON') {
    return false
  }
  return !isArmedToolChip(target)
}

// The keystrokes a tool has already answered. Held weakly, so an event is
// forgotten as soon as the browser is done with it.
const claimedKeystrokes = new WeakSet<KeyboardEvent>()

/**
 * Record that a tool has answered this keystroke, so the later rungs of the Escape
 * ladder stand down. A tool claims only when it actually did something: cancelling
 * an open run claims, pressing Escape at rest does not.
 */
export function claimKeystroke(event: KeyboardEvent): void {
  claimedKeystrokes.add(event)
}

/** Whether any tool has already answered this keystroke. */
export function wasKeystrokeClaimed(event: KeyboardEvent): boolean {
  return claimedKeystrokes.has(event)
}

/**
 * Subscribes one window keydown listener while a tool is armed. The handler is read
 * through a ref refreshed every render, so the subscription changes only when the
 * tool arms or disarms. A render-scoped subscription would re-add the listener
 * mid-keystroke when a sibling hook updates state inside the same keydown, and the
 * DOM drops a listener re-added during dispatch, silently swallowing the key.
 */
export function useArmedToolKeydown(
  armed: boolean,
  onKeyDown: (event: KeyboardEvent) => void,
): void {
  const handlerRef = useRef(onKeyDown)
  handlerRef.current = onKeyDown
  useEffect(() => {
    if (!armed) {
      return undefined
    }
    const listener = (event: KeyboardEvent): void => handlerRef.current(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [armed])
}

const TOGGLE_INPUT_TYPES: ReadonlySet<string> = new Set(['radio', 'checkbox'])

function isToggleInput(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement && TOGGLE_INPUT_TYPES.has(target.type)
}

/**
 * A radio or checkbox answers only to the arrows, Home, End and Space; Enter, Escape and
 * Backspace pass through, so the armed tool keeps them while such a control holds focus.
 */
function fieldOwnsKey(target: EventTarget | null, key: string): boolean {
  if (!isTextEntry(target)) {
    return false
  }
  if (isToggleInput(target)) {
    return CONTROL_NAVIGATION_KEYS.has(key) || key === ' '
  }
  return true
}

/**
 * Whether a key is not the armed tool's: a field that answers to it (a radio or
 * checkbox answers only to its navigation keys and Space, every other field to every
 * key), a button's own Enter, or a press an entity proxy already handled.
 */
export function keyBelongsElsewhere(event: KeyboardEvent): boolean {
  return (
    fieldOwnsKey(event.target, event.key) ||
    buttonOwnsEnter(event.target, event.key) ||
    isActivationPressAlreadyHandled(event)
  )
}
