import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftPerp, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'
import type { RoofPoint } from './roof-body'
import type { SampledSurface } from './roof-line-surfaces'
import type { RoofLine, RoofLineKind } from './roof-lines'

/** An edge part of a visible piece that is a crease between surfaces of two bodies. */
export interface CreasePart {
  kind: RoofLineKind
  /** The part's ends, in world heights. */
  worldEdge: readonly [RoofPoint, RoofPoint]
  left: SampledSurface
  right: SampledSurface
}

/** A run of crease parts along the line where two planes cross, from end to end along it. */
interface Stretch {
  low: RoofPoint
  high: RoofPoint
}

/** Whether two parts are one crease: one kind between the same two planes, on either side. */
function samePair(first: CreasePart, second: CreasePart): boolean {
  if (first.kind !== second.kind) return false
  const planes = new Set([first.left.plane, first.right.plane])
  return planes.has(second.left.plane) && planes.has(second.right.plane)
}

/** The parts of one crease, never empty. */
type CreaseGroup = [CreasePart, ...CreasePart[]]

function groupedByPair(parts: readonly CreasePart[]): CreaseGroup[] {
  const groups: CreaseGroup[] = []
  for (const part of parts) {
    const group = groups.find((members) => members.some((member) => samePair(member, part)))
    if (group === undefined) groups.push([part])
    else group.push(part)
  }
  return groups
}

/** The plan direction of the line where the two planes on the sides of the part cross. */
function crossingDirection(part: CreasePart): Point {
  return unit(leftPerp(subtract(part.left.plane.gradient, part.right.plane.gradient)))
}

/**
 * The parts of one crease joined where they overlap or meet within the length tolerance along
 * the crossing line; each stretch runs from its outermost corner to its outermost corner.
 */
function stretchesAlong(parts: readonly CreasePart[], direction: Point): Stretch[] {
  const along = (point: Point): number => dot(point, direction)
  const spans = parts
    .map(({ worldEdge: [from, to] }) =>
      along(from) <= along(to) ? { low: from, high: to } : { low: to, high: from },
    )
    .sort((first, second) => along(first.low) - along(second.low))
  return spans.reduce<Stretch[]>((stretches, span) => {
    const last = stretches.at(-1)
    if (last === undefined || along(span.low) > along(last.high) + LENGTH_TOLERANCE_MM) {
      return [...stretches, span]
    }
    const high = along(span.high) > along(last.high) ? span.high : last.high
    return [...stretches.slice(0, -1), { low: last.low, high }]
  }, [])
}

function aboveElevation(point: RoofPoint, elevation: number): RoofPoint {
  return { x: point.x, y: point.y, height: point.height - elevation }
}

/**
 * One line for each stretch of each crease among the parts, its ends in heights above the
 * elevation. Parts of one crease from either body add to its extent, so the line runs as far
 * whichever body lists it.
 */
export function creasePairLines(parts: readonly CreasePart[], elevation: number): RoofLine[] {
  return groupedByPair(parts).flatMap((group) => {
    const [first] = group
    return stretchesAlong(group, crossingDirection(first)).map(({ low, high }) => ({
      kind: first.kind,
      from: aboveElevation(low, elevation),
      to: aboveElevation(high, elevation),
    }))
  })
}
