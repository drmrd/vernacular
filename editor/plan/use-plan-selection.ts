import { useRef, useState, type Dispatch, type PointerEvent, type SetStateAction } from 'react'
import { elementKey, type ElementKindRegistry, type Point, type SceneGraph } from '../../core'
import type { SelectionStore } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { useElementKinds } from './element-kinds-context'
import type { Bounds } from './fit'
import { resolveMarqueeSelection } from './marquee-selection'
import { planClickTarget } from './plan-click-target'
import { withoutBackdrop } from './plan-backdrop'
import type { PlanSelectables } from './plan-hit-test'
import {
  advanceSelectGesture,
  beginSelectGesture,
  endSelectGesture,
  type SelectEndEffect,
  type SelectGestureState,
} from './select-gesture'
import { eventToCanvas } from './use-viewport-controls'
import { panBy, screenToWorld, type Viewport } from './viewport'

const PRIMARY_BUTTON = 0

interface PlanSelectionDeps {
  graph: SceneGraph
  selection: SelectionStore
  tool: ToolId
  viewport: Viewport
  setViewport: Dispatch<SetStateAction<Viewport>>
  // Whether the dimensions overlay is currently shown; a hidden dimension falls
  // through to whatever else is beneath the click, matching what is visible.
  dimensionsVisible: boolean
}

export interface PlanSelection {
  marquee: Bounds | undefined
  // True while a primary-button drag is panning the view, so the cursor can show the
  // closed hand. Middle-mouse and spacebar pans are tracked separately in the controls.
  panning: boolean
  onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerUp: (event: PointerEvent<HTMLCanvasElement>) => void
}

// The element kind registry, the mutable gesture state, and the marquee/panning setters, bundled so the handlers
// stay a single parameter object beside their deps (mirrors use-selection-move).
interface GestureHandle {
  kinds: ElementKindRegistry
  stateRef: { current: SelectGestureState | null }
  setMarquee: (marquee: Bounds | undefined) => void
  setPanning: (panning: boolean) => void
}

function selectablesOver(
  graph: SceneGraph,
  deps: PlanSelectionDeps,
  kinds: ElementKindRegistry,
): PlanSelectables {
  const hiddenNodeIds = new Set(
    deps.dimensionsVisible ? [] : graph.dimensions.map((dimension) => dimension.id),
  )
  return { graph, kinds, hiddenNodeIds }
}

function selectablesOf(deps: PlanSelectionDeps, kinds: ElementKindRegistry): PlanSelectables {
  return selectablesOver(deps.graph, deps, kinds)
}

function marqueeSelectablesOf(
  deps: PlanSelectionDeps,
  kinds: ElementKindRegistry,
): PlanSelectables {
  return selectablesOver(withoutBackdrop(deps.graph), deps, kinds)
}

/**
 * A bare click selects, toggles (with shift), or clears the selection. The click
 * target is the hit of the highest kind priority, so a piece or wall over the
 * underlay selects rather than the image.
 */
function applyClick(
  deps: PlanSelectionDeps,
  kinds: ElementKindRegistry,
  click: { world: Point; shift: boolean },
): void {
  const hit = planClickTarget(selectablesOf(deps, kinds), click.world)
  if (hit === null) {
    if (!click.shift) {
      deps.selection.clear()
    }
    return
  }
  if (click.shift) {
    deps.selection.toggle(elementKey(hit))
  } else {
    deps.selection.select(elementKey(hit))
  }
}

/**
 * Applies the release outcome: a click selects, a marquee folds its window or
 * crossing result into the selection (replace, add, or subtract), a pan does nothing.
 */
function applyEndEffect(
  deps: PlanSelectionDeps,
  kinds: ElementKindRegistry,
  effect: SelectEndEffect,
): void {
  if (effect.kind === 'click') {
    applyClick(deps, kinds, effect)
  } else if (effect.kind === 'marquee') {
    const selectables = marqueeSelectablesOf(deps, kinds)
    deps.selection.setSelection(
      resolveMarqueeSelection(selectables, deps.selection.getSelectedIds(), effect).map(elementKey),
    )
  }
}

function releaseCapture(event: PointerEvent<HTMLCanvasElement>): void {
  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
    event.currentTarget.releasePointerCapture(event.pointerId)
  }
}

function pointerDown(
  deps: PlanSelectionDeps,
  handle: GestureHandle,
  event: PointerEvent<HTMLCanvasElement>,
): void {
  if (deps.tool !== 'select' || event.button !== PRIMARY_BUTTON) {
    return
  }
  const canvas = eventToCanvas(event, event.currentTarget)
  handle.stateRef.current = beginSelectGesture(screenToWorld(canvas, deps.viewport), canvas)
  event.currentTarget.setPointerCapture(event.pointerId)
}

function pointerMove(
  deps: PlanSelectionDeps,
  handle: GestureHandle,
  event: PointerEvent<HTMLCanvasElement>,
): void {
  const gesture = handle.stateRef.current
  if (gesture === null) {
    return
  }
  const canvas = eventToCanvas(event, event.currentTarget)
  const world = screenToWorld(canvas, deps.viewport)
  const result = advanceSelectGesture(gesture, {
    world,
    canvas,
    shift: event.shiftKey,
    alt: event.altKey,
  })
  handle.stateRef.current = result.state
  if (result.marquee) {
    handle.setMarquee(result.marquee)
  }
  const delta = result.panDelta
  if (delta) {
    deps.setViewport((viewport) => panBy(viewport, delta))
    handle.setPanning(true)
  }
}

function pointerUp(
  deps: PlanSelectionDeps,
  handle: GestureHandle,
  event: PointerEvent<HTMLCanvasElement>,
): void {
  const gesture = handle.stateRef.current
  handle.stateRef.current = null
  handle.setMarquee(undefined)
  handle.setPanning(false)
  releaseCapture(event)
  if (gesture === null) {
    return
  }
  const world = screenToWorld(eventToCanvas(event, event.currentTarget), deps.viewport)
  applyEndEffect(
    deps,
    handle.kinds,
    endSelectGesture(gesture, { world, shift: event.shiftKey, alt: event.altKey }),
  )
}

/**
 * The select tool's primary-button pointer lifecycle, resolved by the pure
 * `select-gesture` machine: a plain drag pans the view, a Shift- or Alt-drag
 * rubber-bands a marquee, and a bare click selects, shift-toggles, or clears. A
 * left-to-right marquee takes the entities fully inside it, a right-to-left marquee
 * also takes the ones it crosses. The operation locks in from the modifiers held
 * at the moment the drag flips from pending into marquee mode: Shift alone
 * replaces the selection, Alt alone subtracts, and Shift+Alt together add;
 * modifiers held at release play no part. A press on an already-selected entity
 * is grabbed earlier by the move-drag, so this never sees it. Inert under any
 * tool but `select`.
 */
export function usePlanSelection(deps: PlanSelectionDeps): PlanSelection {
  const stateRef = useRef<SelectGestureState | null>(null)
  const [marquee, setMarquee] = useState<Bounds | undefined>(undefined)
  const [panning, setPanning] = useState(false)
  const kinds = useElementKinds()
  const handle: GestureHandle = { kinds, stateRef, setMarquee, setPanning }
  return {
    marquee,
    panning,
    onPointerDown: (event) => pointerDown(deps, handle, event),
    onPointerMove: (event) => pointerMove(deps, handle, event),
    onPointerUp: (event) => pointerUp(deps, handle, event),
  }
}
