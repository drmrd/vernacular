import type { recordingContext } from './draw-plan-test-fixtures'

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
