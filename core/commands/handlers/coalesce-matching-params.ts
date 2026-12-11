import type { Command } from '../command'

/**
 * Merges a command with the immediately preceding one when both have the same type and the
 * previous params hold the same value for every key in `ids`, so one gesture is one undo step.
 * `rebuild` runs only while coalescing, never at construction time, which would recurse.
 */
export function coalesceMatchingParams(
  ids: Readonly<Record<string, string>>,
  rebuild: () => Command,
): (previous: Command) => Command | null {
  return (previous) => {
    const next = rebuild()
    if (previous.type !== next.type) return null
    const before = previous.params as Record<string, unknown>
    return Object.entries(ids).every(([key, value]) => before[key] === value) ? next : null
  }
}
