/** Each press that leaves a list by Escape, by its name and the modifiers held with the key. */
export const ESCAPES_OF_A_LIST: readonly (readonly [string, KeyboardEventInit])[] = [
  ['Escape', {}],
  ['Ctrl+Escape', { ctrlKey: true }],
]

/** Puts a list on the page and the keyboard focus on it. */
export function focusedList(): HTMLSelectElement {
  const list = document.body.appendChild(document.createElement('select'))
  list.focus()
  return list
}
