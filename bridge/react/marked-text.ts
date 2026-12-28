import { isTextEntry } from './text-entry'

/** Whether text on the page outside a field is marked. Spaces and line ends alone do not count. */
export function hasMarkedText(): boolean {
  const selection = window.getSelection()
  const markedText = selection?.toString() ?? ''
  const start = selection?.anchorNode ?? null
  const markedElement = start instanceof Text ? start.parentElement : start
  return markedText.trim() !== '' && !isTextEntry(markedElement)
}

/** Takes the marking off the text on the page, which a press on a canvas leaves in place. */
export function dropMarkedText(): void {
  window.getSelection()?.removeAllRanges()
}
