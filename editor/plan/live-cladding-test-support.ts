import { act } from '@testing-library/react'
import { assignSurfaceTreatment } from '../../core'
import type { Point, Project, SurfaceRef, SurfaceTreatment } from '../../core'
import { mountRoofTool } from '../elements/roof/roof-tool-test-support'
import { FINISHES, finishesAt, stripsIn } from './cladding-on-the-plan-test-support'
import type { recordingContext } from './draw-plan-test-fixtures'
import { recordThePaint } from './record-the-paint-test-support'
import type { Viewport } from './viewport'

type Recorder = ReturnType<typeof recordingContext>

const PROBE_MM = 1000

/** The painted paths of the last drawing of the plan, which starts at the last clearRect. */
function lastDrawingOf(recorder: Recorder): Pick<Recorder, 'paintedPaths'> {
  const earlier = recorder.ops.slice(0, recorder.ops.lastIndexOf('clearRect'))
  const painted = earlier.filter((op) => op === 'fill' || op === 'stroke').length
  return { paintedPaths: recorder.paintedPaths.slice(painted) }
}

/** The live plan over a project, with what its finish strips show in the last drawing. */
export function mountCladPlan(project: Project, activeFloorId = 'ground') {
  const recorder = recordThePaint()
  const plan = mountRoofTool({ project, activeFloorId })
  const viewport = (): Viewport => {
    const origin = plan.clientOf({ x: 0, y: 0 })
    const east = plan.clientOf({ x: PROBE_MM, y: 0 })
    const scale = (east.clientX - origin.clientX) / PROBE_MM
    return { scale, offset: { x: origin.clientX, y: origin.clientY } }
  }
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
    finishesAt: (places: Record<string, Point>) =>
      finishesAt(lastDrawingOf(recorder), places, viewport()),
    /** Every strip of any finish of `FINISHES` in the last drawing. */
    strips: (): Point[][] =>
      Object.values(FINISHES).flatMap((finish) =>
        stripsIn(lastDrawingOf(recorder), finish, viewport()),
      ),
  }
}
