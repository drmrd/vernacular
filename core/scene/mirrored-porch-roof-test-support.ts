import type { Porch } from '../model/porch'
import type { RoofSceneNode } from './roof-scene-node'

interface Spot {
  x: number
  y: number
  height?: number
}

/**
 * The porch as its mirror image across the line x = 0, with the winding kept: each edge keeps its id,
 * its kind, and its attachment, and lies where the mirror image of the old edge lies.
 */
export function mirroredAcrossX(porch: Porch): Porch {
  const { outline } = porch
  return {
    ...porch,
    outline: outline
      .map((edge, index) => {
        const end = outline[(index + 1) % outline.length]!.start
        return { ...edge, start: { x: -end.x, y: end.y } }
      })
      .reverse(),
  }
}

/** A whole number of millimeters, with no negative zero. */
function whole(value: number): number {
  return Math.round(value) + 0
}

function key(spot: Spot): string {
  return `${whole(spot.x)},${whole(spot.y)},${whole(spot.height ?? 0)}`
}

/** The corners as one string, whichever corner comes first and whichever way they run. */
function cornersKey(corners: readonly Spot[]): string {
  return corners.map(key).sort().join(' ')
}

/** The area of the polygon in plan, the same whichever way its corners run. */
function planAreaOf(corners: readonly Spot[]): number {
  const doubled = corners.reduce((sum, from, index) => {
    const to = corners[(index + 1) % corners.length]!
    return sum + from.x * to.y - to.x * from.y
  }, 0)
  return Math.abs(doubled) / 2
}

function mirroredSpot<Point extends Spot>(spot: Point): Point {
  return { ...spot, x: -spot.x }
}

export interface RoofParts {
  planes: string[]
  lines: string[]
  fascias: string[]
  soffits: string[]
  eaveEnds: string[]
}

/**
 * What the roof node draws, as strings that do not depend on the order of the parts, the first
 * corner of a part, or the direction a part runs, so two roofs that draw the same compare equal. A
 * plane is its plan area, summed over its pieces so that a part drawn twice shows, and the extremes
 * of its corners, so that how the plane is cut into pieces does not matter.
 * With `mirrored`, the roof is read as its own mirror image across x = 0.
 */
export function partsOf(node: RoofSceneNode, mirrored = false): RoofParts {
  const at = <Point extends Spot>(spot: Point): Point => (mirrored ? mirroredSpot(spot) : spot)
  return {
    planes: node.planes
      .map((plane) => {
        const corners = plane.pieces.flat().map(at)
        const box = [
          [Math.min, 'x'],
          [Math.max, 'x'],
          [Math.min, 'y'],
          [Math.max, 'y'],
          [Math.min, 'height'],
          [Math.max, 'height'],
        ] as const
        const extremes = box.map(([pick, axis]) => whole(pick(...corners.map((c) => c[axis]))))
        const area = plane.pieces.reduce((sum, piece) => sum + planAreaOf(piece.map(at)), 0)
        return `${plane.edgeId}|${plane.tier ?? ''}|${whole(area)}|${extremes.join(',')}`
      })
      .sort(),
    lines: node.lines
      .map((line) => `${line.kind}|${cornersKey([at(line.from), at(line.to)])}`)
      .sort(),
    fascias: node.fascias
      .map(
        (fascia) =>
          `${fascia.edgeId}|${cornersKey([at(fascia.from), at(fascia.to)])}|${whole(fascia.bottom)}|${whole(fascia.top)}`,
      )
      .sort(),
    soffits: node.soffits
      .map(
        (soffit) =>
          `${soffit.edgeId}|${whole(soffit.height)}|${cornersKey(soffit.corners.map(at))}`,
      )
      .sort(),
    eaveEnds: node.eaveEnds
      .map((end) => `${end.edgeId}|${end.kind}|${cornersKey(end.corners.map(at))}`)
      .sort(),
  }
}
