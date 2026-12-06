import type { RoofEdge, RoofEdgeKind } from '../index'

const SQUARE_MM = 8000
const TURN_DIVISOR = 6
const TURNED_SQUARE_RADIANS = Math.PI / TURN_DIVISOR

/** Edge kinds for the sample outline sides, in south, east, north, west order. */
export function kindsRecord(...kinds: RoofEdgeKind[]): Record<string, RoofEdgeKind> {
  const ids = ['south', 'east', 'north', 'west']
  return Object.fromEntries(kinds.map((kind, index) => [ids[index], kind]))
}

export function kindsById(...entries: [string, RoofEdgeKind][]): Record<string, RoofEdgeKind> {
  return Object.fromEntries(entries)
}

export function startingAt(outline: readonly RoofEdge[], first: number): RoofEdge[] {
  return [...outline.slice(first), ...outline.slice(0, first)]
}

export function eachStart(outline: readonly RoofEdge[]): RoofEdge[][] {
  return outline.map((_, first) => startingAt(outline, first))
}

export function trapezoid(): RoofEdge[] {
  return [
    { id: 'long-base', start: { x: 0, y: 0 }, kind: 'eave' },
    { id: 'right-leg', start: { x: 7000, y: 0 }, kind: 'eave' },
    { id: 'short-base', start: { x: 4000, y: 4000 }, kind: 'eave' },
    { id: 'left-leg', start: { x: 3000, y: 4000 }, kind: 'eave' },
  ]
}

export function taperedBlock(): RoofEdge[] {
  return [
    { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
    { id: 'east', start: { x: 10000, y: 0 }, kind: 'eave' },
    { id: 'north', start: { x: 10000, y: 4000 }, kind: 'eave' },
    { id: 'west', start: { x: 0, y: 6000 }, kind: 'eave' },
  ]
}

export function triangle(): RoofEdge[] {
  return [
    { id: 'base', start: { x: 0, y: 0 }, kind: 'eave' },
    { id: 'right', start: { x: 6000, y: 0 }, kind: 'eave' },
    { id: 'left', start: { x: 3000, y: 5000 }, kind: 'eave' },
  ]
}

export function pentagon(): RoofEdge[] {
  return [
    { id: 'a', start: { x: 0, y: 0 }, kind: 'eave' },
    { id: 'b', start: { x: 6000, y: 0 }, kind: 'eave' },
    { id: 'c', start: { x: 8000, y: 4000 }, kind: 'eave' },
    { id: 'd', start: { x: 3000, y: 7000 }, kind: 'eave' },
    { id: 'e', start: { x: -2000, y: 4000 }, kind: 'eave' },
  ]
}

/** The outline with the given edges set to the given kinds, every other edge unchanged. */
export function withKinds(
  outline: readonly RoofEdge[],
  kinds: Record<string, RoofEdgeKind>,
): RoofEdge[] {
  return outline.map((edge) => ({ ...edge, kind: kinds[edge.id] ?? edge.kind }))
}

/** The outline turned about the origin, so that its edge lengths and ties carry rounding noise. */
export function rotated(outline: readonly RoofEdge[], radians: number): RoofEdge[] {
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return outline.map((edge) => ({
    ...edge,
    start: {
      x: edge.start.x * cos - edge.start.y * sin,
      y: edge.start.x * sin + edge.start.y * cos,
    },
  }))
}

export function turnedSquare(radians = TURNED_SQUARE_RADIANS): RoofEdge[] {
  const corners = [
    { x: 0, y: 0 },
    { x: SQUARE_MM, y: 0 },
    { x: SQUARE_MM, y: SQUARE_MM },
    { x: 0, y: SQUARE_MM },
  ]
  return rotated(
    corners.map((start, index) => ({ id: `edge-${index}`, start, kind: 'eave' as const })),
    radians,
  )
}
