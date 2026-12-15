import type { Point } from '../model/types'

/** A value along an edge: start + rise * fraction, fraction from 0 to 1. */
export interface AlongEdge {
  start: number
  rise: number
}

export function valueAt(line: AlongEdge, fraction: number): number {
  return line.start + line.rise * fraction
}

/** The line a point-wise value draws between the edge's two ends. */
export function alongEdge(from: Point, to: Point, valueOf: (point: Point) => number): AlongEdge {
  const start = valueOf(from)
  return { start, rise: valueOf(to) - start }
}
