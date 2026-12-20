import type { CompassPoint } from '../../core'

/** A part of an element and the compass side it is on. */
export interface PartOnSide {
  id: string
  side: CompassPoint
}

/** The name of a part by the compass side it is on, for example "Northeast corner". */
export function namedBySide(side: CompassPoint, part: string): string {
  return `${side.charAt(0).toUpperCase()}${side.slice(1)} ${part}`
}

/** The name of each part, by id: "South steps", or "South steps 2" for the second on a shared side. */
export function namesBySide(
  parts: readonly PartOnSide[],
  part: string,
): ReadonlyMap<string, string> {
  return new Map(
    parts.map((named) => {
      const sharing = parts.filter((other) => other.side === named.side)
      const title = namedBySide(named.side, part)
      return [named.id, sharing.length > 1 ? `${title} ${sharing.indexOf(named) + 1}` : title]
    }),
  )
}
