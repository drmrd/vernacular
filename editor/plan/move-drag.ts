import {
  translateElements,
  translatePoint,
  type ElementRef,
  type Point,
  type ProjectCommand,
  type TRANSLATE_ELEMENTS,
  type UnitPreferences,
} from '../../core'
import type { PreviewSegment } from './draw-plan'
import { dragReadout, type DragReadout } from './drag-readout'

export type MoveDragState =
  | { phase: 'idle' }
  | { phase: 'dragging'; origin: Point; segments: readonly PreviewSegment[] }

export const IDLE_MOVE_DRAG: MoveDragState = { phase: 'idle' }

type DraggingMoveDrag = Extract<MoveDragState, { phase: 'dragging' }>

export interface MoveDragResult {
  state: MoveDragState
  command?: ProjectCommand<typeof TRANSLATE_ELEMENTS>
}

/** What a committed move needs: the moved element references and the optional snap resolver. */
export interface MoveDragCommit {
  /** The references the release moves. Empty gives no command. */
  elements: readonly ElementRef[]
  snap?: (point: Point) => Point
}

function dragDelta(origin: Point, pointer: Point): Point {
  return { x: pointer.x - origin.x, y: pointer.y - origin.y }
}

/**
 * The rigid translation the whole group moves by. The first segment's start is the
 * representative anchor: `snap` resolves the anchor's proposed position, and the
 * difference from its original position is the delta every segment shares. Without a
 * `snap` resolver (or with no segments to anchor on) this is the raw pointer delta.
 */
function snappedDragDelta(
  state: DraggingMoveDrag,
  pointer: Point,
  snap?: (point: Point) => Point,
): Point {
  const rawDelta = dragDelta(state.origin, pointer)
  const anchor = state.segments[0]?.start
  if (snap === undefined || anchor === undefined) return rawDelta
  const snapped = snap(translatePoint(anchor, rawDelta))
  return { x: snapped.x - anchor.x, y: snapped.y - anchor.y }
}

export function beginMoveDrag(origin: Point, segments: readonly PreviewSegment[]): MoveDragState {
  return { phase: 'dragging', origin, segments }
}

export function moveDragGhost(
  state: MoveDragState,
  pointer: Point,
  snap?: (point: Point) => Point,
): readonly PreviewSegment[] {
  if (state.phase !== 'dragging') return []
  const delta = snappedDragDelta(state, pointer, snap)
  return state.segments.map((segment) => ({
    start: translatePoint(segment.start, delta),
    end: translatePoint(segment.end, delta),
  }))
}

/** The live move drag's readout: the distance chip from the grab origin to the pointer. */
export function moveDragReadout(
  state: MoveDragState,
  pointer: Point,
  preferences: UnitPreferences,
): DragReadout | undefined {
  if (state.phase !== 'dragging') return undefined
  return dragReadout(state.origin, pointer, preferences)
}

/**
 * The effective point the live readout measures the grab origin against, so the chip
 * reports the snapped group displacement rather than the raw cursor displacement.
 */
export function moveDragReadoutPoint(
  state: MoveDragState,
  pointer: Point,
  snap?: (point: Point) => Point,
): Point {
  if (state.phase !== 'dragging') return pointer
  return translatePoint(state.origin, snappedDragDelta(state, pointer, snap))
}

export function endMoveDrag(
  state: MoveDragState,
  pointer: Point,
  commit: MoveDragCommit,
): MoveDragResult {
  if (state.phase !== 'dragging') return { state: IDLE_MOVE_DRAG }
  if (commit.elements.length === 0) return { state: IDLE_MOVE_DRAG }
  const delta = snappedDragDelta(state, pointer, commit.snap)
  if (delta.x === 0 && delta.y === 0) return { state: IDLE_MOVE_DRAG }
  return {
    state: IDLE_MOVE_DRAG,
    command: translateElements(commit.elements, delta),
  }
}
