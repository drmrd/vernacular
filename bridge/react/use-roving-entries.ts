import { useRef, useState, type FocusEvent, type KeyboardEvent, type RefObject } from 'react'

const OPTION_SELECTOR = '[role="option"]'

/** What an arrow key does at the end of the list. */
type ListEnds = 'stop' | 'wrap'

export interface RovingEntries {
  /** The place of the entry with the tab stop; 0 for an empty list. */
  focusIndex: number
  /** Goes on the element around the entries, which have role="option". */
  containerRef: RefObject<HTMLDivElement | null>
  /** The tab stop goes to an entry that was focused in another way than with moveFocus. */
  onFocus: (event: FocusEvent<HTMLElement>) => void
  /** An arrow, Home, or End moves the focus. False when the key moves nothing. */
  moveFocus: (key: string) => boolean
  focusEntry: (index: number) => void
  /** Moves the focus as moveFocus does and keeps the presses the list claims from the page. */
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

function targetIndex(key: string, current: number, count: number): number {
  switch (key) {
    case 'ArrowDown':
    case 'ArrowRight':
      return current + 1
    case 'ArrowUp':
    case 'ArrowLeft':
      return current - 1
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return current
  }
}

function withinList(target: number, count: number, ends: ListEnds): number {
  if (ends === 'wrap') return (target + count) % count
  return Math.max(0, Math.min(target, count - 1))
}

function sameIds(before: readonly string[], after: readonly string[]): boolean {
  return before.length === after.length && before.every((id, index) => id === after[index])
}

/**
 * The entry that takes over from a lost one: the first survivor after it in the old list, else the
 * last one before it.
 */
export function successorOf(
  lost: string,
  before: readonly string[],
  after: readonly string[],
): string | undefined {
  const place = before.indexOf(lost)
  const survives = (id: string) => after.includes(id)
  return before.slice(place + 1).find(survives) ?? before.slice(0, place).filter(survives).at(-1)
}

function tabStopAfter(
  tabStop: string | undefined,
  before: readonly string[],
  after: readonly string[],
): string | undefined {
  if (tabStop === undefined) return after[0]
  if (after.includes(tabStop)) return tabStop
  return successorOf(tabStop, before, after) ?? after[0]
}

/** The id of the entry with the tab stop, which stays with its entry as others come and go. */
function useTabStop(ids: readonly string[]) {
  const [tabStop, setTabStop] = useState(ids[0])
  const [knownIds, setKnownIds] = useState(ids)

  // Set in render and not in an effect, so that no frame shows the tab stop on another entry.
  if (!sameIds(knownIds, ids)) {
    setKnownIds(ids)
    setTabStop(tabStopAfter(tabStop, knownIds, ids))
  }
  return [tabStop, setTabStop] as const
}

/**
 * Roving-tabindex focus for a list of entries: one entry is in the tab order at a time, and the
 * arrow keys, Home, and End move the focus. It holds the id of that entry and not its place.
 */
export function useRovingEntries(ids: readonly string[], ends: ListEnds): RovingEntries {
  const [tabStop, setTabStop] = useTabStop(ids)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const focusIndex = Math.max(
    0,
    ids.findIndex((id) => id === tabStop),
  )

  function focusEntry(index: number): void {
    setTabStop(ids[index])
    containerRef.current?.querySelectorAll<HTMLElement>(OPTION_SELECTOR).item(index)?.focus()
  }

  function onFocus(event: FocusEvent<HTMLElement>): void {
    const entries = [...event.currentTarget.querySelectorAll(OPTION_SELECTOR)]
    const index = entries.indexOf(event.target)
    if (index >= 0) setTabStop(ids[index])
  }

  function moveFocus(key: string): boolean {
    if (ids.length === 0) return false
    const next = withinList(targetIndex(key, focusIndex, ids.length), ids.length, ends)
    if (next === focusIndex) return false
    focusEntry(next)
    return true
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>): void {
    // An arrow key belongs to a list with entries, also where the focus cannot move further.
    const claimsArrow = ids.length > 0 && event.key.startsWith('Arrow')
    if (moveFocus(event.key) || claimsArrow) event.preventDefault()
  }

  return { focusIndex, containerRef, onFocus, moveFocus, focusEntry, onKeyDown }
}
