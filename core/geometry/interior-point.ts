import type { Point } from '../model/types'

/** The x of each crossing of a ring's edges with the horizontal line at `y`, each vertex once. */
function ringCrossings(ring: readonly Point[], y: number): number[] {
  return ring.flatMap((current, index) => {
    const previous = ring[(index + ring.length - 1) % ring.length] ?? current
    if (current.y > y === previous.y > y) return []
    return [previous.x + ((y - previous.y) * (current.x - previous.x)) / (current.y - previous.y)]
  })
}

/**
 * A point strictly inside the outline and outside its holes: the middle of the widest stretch of
 * area along a horizontal line near half the outline's height. The line runs halfway between two
 * vertex heights, so it passes through no vertex and along no edge. The same shape gives the same
 * point. Undefined when the outline has no height, so the shape has no interior.
 */
export function interiorPoint(
  outline: readonly Point[],
  holes: readonly (readonly Point[])[] = [],
): Point | undefined {
  const rings = [outline, ...holes]
  const vertexHeights = rings.flatMap((ring) => ring.map((point) => point.y))
  const outlineHeights = outline.map((point) => point.y)
  const middle = (Math.min(...outlineHeights) + Math.max(...outlineHeights)) / 2
  const below = Math.max(...vertexHeights.filter((height) => height <= middle))
  const above = Math.min(...vertexHeights.filter((height) => height > middle))
  const y = (below + above) / 2
  const crossings = rings
    .flatMap((ring) => ringCrossings(ring, y))
    .sort((first, second) => first - second)
  const stretches = crossings.flatMap((from, index) =>
    index % 2 === 0 ? [{ from, to: crossings[index + 1] ?? from }] : [],
  )
  if (stretches.length === 0) return undefined
  const widest = stretches.reduce((best, stretch) =>
    stretch.to - stretch.from > best.to - best.from ? stretch : best,
  )
  return { x: (widest.from + widest.to) / 2, y }
}
