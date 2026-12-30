import { isTextEntry } from './text-entry'

/** Whether text on the page outside a field is marked. Spaces and line ends alone do not count. */
export function hasMarkedText(): boolean {
  const selection = window.getSelection()
  // A field keeps its marked text after the focus leaves it; the page's own selection is then collapsed.
  if (selection === null || selection.isCollapsed) return false
  const start = selection.anchorNode
  const markedElement = start instanceof Text ? start.parentElement : start
  return selection.toString().trim() !== '' && !isTextEntry(markedElement)
}

/** Takes the marking off the text on the page, which a press on a canvas leaves in place. */
export function dropMarkedText(): void {
  window.getSelection()?.removeAllRanges()
}
