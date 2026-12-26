import { useCallback, useState, type PointerEvent } from 'react'
import {
  applyCalibration,
  calibrateUnderlay,
  calibrationScale,
  distance,
  isUnderlayScale,
  UNDERLAY_NODE_PREFIX,
  type PixelSegment,
  type Point,
  type SceneGraph,
  type UnderlaySceneNode,
  type UnitSystem,
} from '../../core'
import type { EditorSession } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { advanceCalibrationTool, calibrationPreviewSegment, worldToPixel } from './calibration-tool'
import type { PreviewSegment } from './draw-plan'
import { readKnownDistance, type KnownDistance } from './known-distance'
import type { NotifyUser } from './notify-user'
import { eventToWorld } from './plan-pointer'
import type { CalibrationArming } from './use-calibration-arming'
import type { Viewport } from './viewport'

export interface CalibrationCommit {
  session: EditorSession
  graph: SceneGraph
  armedUnderlayId: string
  units: UnitSystem
  knownDistance: KnownDistance
  notify: NotifyUser
}

// The reasons a calibration cannot complete, in the words the user reads.
const MISSING_UNDERLAY_MESSAGE =
  'The underlay being calibrated is no longer on this floor. Start the calibration again from the underlay menu.'
const MISSING_KNOWN_DISTANCE_MESSAGE =
  'Enter the known distance, such as 3 m, before the second click.'
const NO_SCALE_MESSAGE =
  'Click two different points on the underlay, with a known distance above 0.'

// The armed underlay's scene node, matched by its raw underlay id against the
// namespaced node id; null when the armed underlay is no longer present.
function armedUnderlayNode(
  graph: SceneGraph,
  armedUnderlayId: string | null,
): UnderlaySceneNode | null {
  const nodeId = `${UNDERLAY_NODE_PREFIX}${armedUnderlayId}`
  return graph.underlays.find((node) => node.id === nodeId) ?? null
}

/**
 * Complete a calibration: read the entered known distance, derive the new scale from
 * the measured segment, in pixels of the image, and dispatch the calibrated
 * placement. Any cancel (no armed node, blank or refused distance, no usable
 * scale) dispatches nothing and reports why through notify, so the click never
 * fails in silence.
 * Returns whether a calibration was dispatched, so the caller can tell a
 * completed calibration from a cancelled one.
 */
export function commitCalibration(segment: PixelSegment, commit: CalibrationCommit): boolean {
  const node = armedUnderlayNode(commit.graph, commit.armedUnderlayId)
  if (node === null) {
    commit.notify(MISSING_UNDERLAY_MESSAGE)
    return false
  }
  const known = readKnownDistance(commit.knownDistance, commit.units)
  if (known.status !== 'read') {
    commit.notify(known.status === 'refused' ? known.sentence : MISSING_KNOWN_DISTANCE_MESSAGE)
    return false
  }
  if (!isUnderlayScale(known.mm / distance(segment.start, segment.end))) {
    commit.notify(NO_SCALE_MESSAGE)
    return false
  }
  const scale = calibrationScale(segment, known.mm)
  const next = applyCalibration(node.placement, scale)
  commit.session.dispatch(calibrateUnderlay(node.floorId, commit.armedUnderlayId, next))
  return true
}

export interface CalibrationInteractionDeps {
  session: EditorSession
  graph: SceneGraph
  tool: ToolId
  viewport: Viewport
  units: UnitSystem
  underlay: CalibrationArming
  notify: NotifyUser
}

export interface CalibrationInteraction {
  calibration: PreviewSegment | undefined
  onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerLeave: () => void
}

// Advance the two-click tool on each calibrate-tool click and commit on the
// completing second click, which also ends the tool; other tools are inert
// here. A click is read with the placement of that moment, so a change of the
// image between the clicks does not change the measurement. A second click on
// the first point commits too, so the user hears why it gives no scale.
function applyCalibrationClick(world: Point, deps: CalibrationInteractionDeps): void {
  const { session, graph, units, underlay, notify } = deps
  const { armedUnderlayId, calibrationToolState } = underlay
  const node = armedUnderlayNode(graph, armedUnderlayId)
  if (armedUnderlayId === null || node === null) {
    notify(MISSING_UNDERLAY_MESSAGE)
    underlay.stopCalibration()
    return
  }
  const pixel = worldToPixel(world, node.placement)
  underlay.setCalibrationToolState(advanceCalibrationTool(calibrationToolState, pixel).state)
  if (calibrationToolState.phase === 'measuring') {
    const measured = { start: calibrationToolState.start, end: pixel }
    const calibrated = commitCalibration(measured, {
      session,
      graph,
      armedUnderlayId,
      units,
      knownDistance: underlay.knownDistance,
      notify,
    })
    if (calibrated) {
      underlay.stopCalibration()
    }
  }
}

/** Drives the two-click calibration measurement; inert unless the calibrate tool is active. */
export function useCalibrationInteraction(
  deps: CalibrationInteractionDeps,
): CalibrationInteraction {
  const { graph, tool, viewport, underlay } = deps
  const [pointer, setPointer] = useState<Point | null>(null)

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (tool === 'calibrate') {
        applyCalibrationClick(eventToWorld(event, viewport), deps)
      }
    },
    [tool, viewport, deps],
  )

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (tool === 'calibrate') {
        setPointer(eventToWorld(event, viewport))
      }
    },
    [tool, viewport],
  )

  const onPointerLeave = useCallback(() => setPointer(null), [])

  const calibration =
    tool === 'calibrate' && pointer
      ? calibrationPreviewSegment(
          underlay.calibrationToolState,
          pointer,
          armedUnderlayNode(graph, underlay.armedUnderlayId)?.placement,
        )
      : undefined

  return { calibration, onPointerDown, onPointerMove, onPointerLeave }
}
