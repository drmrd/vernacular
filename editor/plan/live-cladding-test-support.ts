import { act, fireEvent } from '@testing-library/react'
import { assignSurfaceTreatment } from '../../core'
import type { Point, Project, SurfaceRef, SurfaceTreatment } from '../../core'
import { createImageData } from '../paint/pattern-swatch-test-support'
import { mountRoofTool, type MountRoofToolOptions } from '../elements/roof/roof-tool-test-support'
import {
  ACCENT_HEX,
  FINISHES,
  finishesAt,
  markedAt,
  stripsIn,
} from './cladding-on-the-plan-test-support'
import type { recordingContext } from './draw-plan-test-fixtures'
import { strokesOf } from './face-strip-test-support'
import { canvasOfPlan } from './plan-pointer-test-support'
import { recordThePaint } from './record-the-paint-test-support'
import { screenToWorld, type Viewport } from './viewport'

type Recorder = ReturnType<typeof recordingContext>

const PROBE_MM = 1000

/**
 * What the texture swatches of the inspector paint with. They take the recording context of the
 * plan too, and put an image on it that no test of the plan reads.
 */
const SWATCH_CALLS = {
  createImageData,
  putImageData: (): void => {},
}

/** The painted paths of the last drawing of the plan, which starts at the last clearRect. */
export function lastDrawingOf(recorder: Recorder): Pick<Recorder, 'paintedPaths'> {
  const earlier = recorder.ops.slice(0, recorder.ops.lastIndexOf('clearRect'))
  const painted = earlier.filter((op) => op === 'fill' || op === 'stroke').length
  return { paintedPaths: recorder.paintedPaths.slice(painted) }
}

/** The dashed strokes of the last drawing, in plan millimeters. */
function dashedOfLastDrawing(recorder: Recorder, viewport: Viewport): Point[][] {
  const earlier = recorder.ops.slice(0, recorder.ops.lastIndexOf('clearRect'))
  const before = earlier.filter((op) => op === 'stroke').length
  return recorder.paintedPaths
    .filter((path) => path.paint === 'stroke')
    .filter((_, stroke) => stroke >= before && (recorder.strokeDashes[stroke]?.length ?? 0) > 0)
    .flatMap((path) => path.rings)
    .map((ring) => ring.map(([x, y]) => screenToWorld({ x, y }, viewport)))
}

/** The viewport of a mounted plan, read back from where it puts two plan points. */
export function viewportOf(plan: {
  clientOf: (point: Point) => { clientX: number; clientY: number }
}) {
  const origin = plan.clientOf({ x: 0, y: 0 })
  const east = plan.clientOf({ x: PROBE_MM, y: 0 })
  const scale = (east.clientX - origin.clientX) / PROBE_MM
  return { scale, offset: { x: origin.clientX, y: origin.clientY } }
}

/** The live plan over a project, with what its finish strips and marks show in the last drawing. */
export function mountCladPlan(
  project: Project,
  activeFloorId = 'ground',
  options: Pick<MountRoofToolOptions, 'withInspector'> = {},
) {
  const recorder = recordThePaint()
  Object.assign(recorder.ctx, SWATCH_CALLS)
  const plan = mountRoofTool({ ...options, project, activeFloorId })
  const viewport = (): Viewport => viewportOf(plan)
  return {
    ...plan,
    paint: (ref: SurfaceRef, treatment: SurfaceTreatment): void =>
      act(() => {
        plan.session.dispatch(assignSurfaceTreatment(ref, treatment))
      }),
    undo: (): void =>
      act(() => {
        plan.session.undo()
      }),
    /** How many times the plan has drawn itself since it was mounted. */
    drawings: (): number => recorder.ops.filter((op) => op === 'clearRect').length,
    finishesAt: (places: Record<string, Point>) =>
      finishesAt(lastDrawingOf(recorder), places, viewport()),
    /** The names of the places that a brass mark holds in the last drawing. */
    markedAt: (places: Record<string, Point>) =>
      markedAt(lastDrawingOf(recorder), places, viewport()),
    /** The pointer leaves the plan. */
    leave: () => fireEvent.pointerLeave(canvasOfPlan()),
    /** The dashed lines of the last drawing, as the outline of an area on a ceiling is. */
    dashedLines: (): Point[][] => dashedOfLastDrawing(recorder, viewport()),
    /** The brass lines of the last drawing, as the line along an active wall is. */
    accentLines: (): Point[][] => strokesOf(lastDrawingOf(recorder), ACCENT_HEX, viewport()),
    /** Every strip of any finish of `FINISHES` in the last drawing. */
    strips: (): Point[][] =>
      Object.values(FINISHES).flatMap((finish) =>
        stripsIn(lastDrawingOf(recorder), finish, viewport()),
      ),
  }
}
