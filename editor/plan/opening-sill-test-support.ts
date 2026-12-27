import { expect } from 'vitest'
import type { Point } from '../../core'
import type { recordingContext } from './draw-plan-test-fixtures'
import type { ScreenPoint } from './viewport'

/**
 * The plain stone sill of the sample window on the plan: 1000 wide and centered at x 3000 on a
 * wall 100 thick along y 0, with the outdoors toward negative y.
 */
export const SILL_OUTLINE: readonly Point[] = [
  { x: 2450, y: -50 },
  { x: 2450, y: -90 },
  { x: 3550, y: -90 },
  { x: 3550, y: -50 },
]

type Recorder = ReturnType<typeof recordingContext>

/** One stroke of the canvas, with the screen rings of the path that it painted. */
export interface StrokedPath {
  style: string
  width: number
  rings: [number, number][][]
}

/** The strokes of the last drawing, which starts at the last clearRect where there is one. */
export function strokedPaths(recorder: Recorder): StrokedPath[] {
  let strokes: StrokedPath[] = []
  let painted = 0
  let stroked = 0
  for (const op of recorder.ops) {
    if (op === 'clearRect') strokes = []
    if (op !== 'fill' && op !== 'stroke') continue
    const { rings } = recorder.paintedPaths[painted++]!
    if (op === 'stroke') strokes.push({ ...recorder.strokes[stroked++]!, rings })
  }
  return strokes
}

/** The strokes whose path is one line through the screen points, in their order, and no other. */
export function strokesThrough(
  strokes: readonly StrokedPath[],
  points: readonly ScreenPoint[],
): StrokedPath[] {
  const line = points.map(({ x, y }) => [expect.closeTo(x), expect.closeTo(y)])
  const isTheLine = ({ rings }: StrokedPath): boolean =>
    rings.length === 1 && rings[0]!.length === line.length && matches(rings[0]!, line)
  return strokes.filter(isTheLine)
}

function matches(actual: unknown, expected: unknown): boolean {
  try {
    expect(actual).toEqual(expected)
    return true
  } catch {
    return false
  }
}
