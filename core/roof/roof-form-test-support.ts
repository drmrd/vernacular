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

export function turnedSquare(): RoofEdge[] {
  const corners = [
    { x: 0, y: 0 },
    { x: SQUARE_MM, y: 0 },
    { x: SQUARE_MM, y: SQUARE_MM },
    { x: 0, y: SQUARE_MM },
  ]
  const cos = Math.cos(TURNED_SQUARE_RADIANS)
  const sin = Math.sin(TURNED_SQUARE_RADIANS)
  return corners.map(({ x, y }, index) => ({
    id: `edge-${index}`,
    start: { x: x * cos - y * sin, y: x * sin + y * cos },
    kind: 'eave',
  }))
}
