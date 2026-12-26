import { useRef, type Dispatch, type SetStateAction } from 'react'
import { type ElementKindRegistry, type PlanBounds, type Point, type SceneGraph } from '../../core'
import type { SelectionStore } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { catchDistanceMm } from './catch-distance'
import { useElementKinds } from './element-kinds-context'
import { resolveMarqueeSelection } from './marquee-selection'
import { planClickTarget } from './plan-click-target'
import { withoutBackdrop } from './plan-backdrop'
import type { PlanSelectables } from './plan-hit-test'
import {
  advanceSelectGesture,
  beginSelectGesture,
  endSelectGesture,
  type SelectEndEffect,
  type SelectMoveResult,
  type SelectMoveSample,
} from './select-gesture'
import { eventToCanvas } from './plan-pointer'
import { usePlanDrag, type PlanDragHandlers, type ReleaseModifiers } from './use-plan-drag'
import { panBy, type Viewport } from './viewport'

interface PlanSelectionDeps {
  graph: SceneGraph
  selection: SelectionStore
  tool: ToolId
  viewport: Viewport
  setViewport: Dispatch<SetStateAction<Viewport>>
  // The nodes the plan does not draw; a hidden node falls through to whatever else
  // is beneath the click, matching what is visible.
  hiddenNodeIds: ReadonlySet<string>
}

export interface PlanSelection extends PlanDragHandlers {
  marquee: PlanBounds | undefined
  // True while a primary-button drag is panning the view, so the cursor can show the
  // closed hand. Middle-mouse and spacebar pans are tracked separately in the controls.
  panning: boolean
  /** Does what a click at this point does. A drag of a selected element sends its clicks here. */
  clickAt: (world: Point, modifiers: ReleaseModifiers) => void
}

function selectablesOver(
  graph: SceneGraph,
  deps: PlanSelectionDeps,
  kinds: ElementKindRegistry,
): PlanSelectables {
  return { graph, kinds, hiddenNodeIds: deps.hiddenNodeIds }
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
  const catchMm = catchDistanceMm(deps.viewport)
  const hit = planClickTarget(selectablesOf(deps, kinds), click.world, catchMm)
  if (hit === null) {
    if (!click.shift) {
      deps.selection.clear()
    }
    return
  }
  if (click.shift) {
    deps.selection.toggle(hit)
  } else {
    deps.selection.select(hit)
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
      resolveMarqueeSelection(selectables, deps.selection.getSelectedElements(), effect),
    )
  }
}

type EventSample = Omit<SelectMoveSample, 'world'>

/** Runs the handlers of the drag, recording what the gesture machine reads from each event. */
function sampledHandlers(
  handlers: PlanDragHandlers,
  record: (sample: EventSample) => void,
): PlanDragHandlers {
  const sampled =
    (handle: PlanDragHandlers['onPointerMove']): PlanDragHandlers['onPointerMove'] =>
    (event) => {
      const canvas = eventToCanvas(event, event.currentTarget)
      record({ canvas, shift: event.shiftKey, alt: event.altKey })
      return handle(event)
    }
  return {
    ...handlers,
    onPointerDown: sampled(handlers.onPointerDown),
    onPointerMove: sampled(handlers.onPointerMove),
    onPointerUp: sampled(handlers.onPointerUp),
  }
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
 * is grabbed earlier by a drag of that entity, which sends it to `clickAt` when it
 * is released as a click. Inert under any tool but `select`.
 */
export function usePlanSelection(deps: PlanSelectionDeps): PlanSelection {
  const { tool, viewport, setViewport } = deps
  const kinds = useElementKinds()
  const sampleRef = useRef<EventSample>({ canvas: { x: 0, y: 0 }, shift: false, alt: false })
  const finish = ({ state }: SelectMoveResult, world: Point) =>
    applyEndEffect(deps, kinds, endSelectGesture(state, { world, ...sampleRef.current }))
  const { held, handlers } = usePlanDrag<SelectMoveResult>({
    viewport,
    grab: (press) =>
      tool === 'select' ? { state: beginSelectGesture(press, sampleRef.current.canvas) } : null,
    move: ({ state }, world) => {
      const result = advanceSelectGesture(state, { world, ...sampleRef.current })
      const { panDelta } = result
      if (panDelta) {
        setViewport((current) => panBy(current, panDelta))
      }
      return result
    },
    drop: finish,
    click: finish,
  })
  const record = (sample: EventSample) => {
    sampleRef.current = sample
  }
  return {
    marquee: held?.marquee,
    panning: held?.state.mode === 'panning',
    clickAt: (world, { shift }) => applyClick(deps, kinds, { world, shift }),
    ...sampledHandlers(handlers, record),
  }
}
