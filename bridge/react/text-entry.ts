// Fields that swallow whatever is typed into them: editing a name, a thickness,
// or an angle, and choosing from a menu, all belong to the control rather than to
// a tool shortcut.
const TEXT_ENTRY_TAGS: ReadonlySet<string> = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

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
 * navigates with, which is what the editor's `ownsKeystroke` answers.
 */
export function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  return TEXT_ENTRY_TAGS.has(target.tagName) || isEditableRegion(target)
}

const TOGGLE_INPUT_TYPES: ReadonlySet<string> = new Set(['radio', 'checkbox'])

export function isToggleInput(target: EventTarget | null): target is HTMLInputElement {
  return target instanceof HTMLInputElement && TOGGLE_INPUT_TYPES.has(target.type)
}

/** Whether the target is a list, a checkbox, a radio button, or a slider: a control with no text to edit. */
export function isChoiceControl(target: EventTarget | null): boolean {
  const isList = target instanceof HTMLSelectElement
  const isSlider = target instanceof HTMLInputElement && target.type === 'range'
  return isList || isSlider || isToggleInput(target)
}

/** Whether the target is a field that takes letters: a text entry, and not a radio, checkbox, or range input. */
export function takesLetters(target: EventTarget | null): boolean {
  const isSlider = target instanceof HTMLInputElement && target.type === 'range'
  return isTextEntry(target) && !isToggleInput(target) && !isSlider
}
