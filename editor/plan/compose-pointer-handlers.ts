import type { PointerEvent } from 'react'
import { isPrimaryPress } from './plan-pointer'
import type { ToolPointerHandlers } from '../tools/tool-entry'
import type { DimensionTool } from './use-dimension-tool'
import type { ElementHandleEditing } from './use-element-handles'
import type { OpeningPlacement } from './use-opening-placement'
import type { OpeningResizing } from './use-opening-resizing'
import type { PlanDragHandlers } from './use-plan-drag'
import type { PlanHover } from './use-plan-hover'
import type { PlanInteraction } from './use-plan-interaction'
import type { PlanSelection } from './use-plan-selection'
import type { PlanUnderlayLayer } from './use-underlay'
import type { FurniturePlacementHandlers } from './use-furniture-layer'
import type { StairPlacement } from './use-stair-placement'
import type { SelectionMove } from './use-selection-move'
import type { UnderlayMove } from './use-underlay-move'
import type { ViewportControls } from './use-viewport-controls'
import type { WallEditing } from './use-wall-editing'
import type { WallFacePlanHighlight } from './use-wall-face-plan-highlight'

export interface ComposedPointerHandlers {
  onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerUp: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerCancel: (event: PointerEvent<HTMLCanvasElement>) => void
  onLostPointerCapture: (event: PointerEvent<HTMLCanvasElement>) => void
  onDoubleClick: () => void
  onPointerLeave: () => void
  // Keeps the pointer of a press that leaves the canvas, so its release still arrives.
  onHeldPointerLeave: (event: PointerEvent<HTMLCanvasElement>) => void
}

export interface PointerSources {
  controls: ViewportControls
  wallEditing: WallEditing
  elementHandles: ElementHandleEditing
  openingResizing: OpeningResizing
  openingEditing: PlanDragHandlers
  furnitureEditing: PlanDragHandlers
  stairEditing: PlanDragHandlers
  selectionMove: SelectionMove
  // A press on an already-selected underlay drags it; sits beneath the entity
  // move-drag so a selected wall over the image still group-moves.
  underlayMove: UnderlayMove
  interaction: PlanInteraction
  dimensionTool: DimensionTool
  calibration: PlanUnderlayLayer['calibration']
  selection: PlanSelection
  openingPlacement: OpeningPlacement
  furniturePlacement: FurniturePlacementHandlers
  stairPlacement: StairPlacement
  hover: PlanHover
  // The reverse finish-chip link: hovering a selected wall's face previews its A/B chip.
  wallFaceHighlight: WallFacePlanHighlight
  // Clears any standing keyboard-authoring announcement. A pointer move or down is a
  // fresh pointer interaction, so it supersedes a stale authoring step ("Wall vertex
  // dropped") that would otherwise keep masking the live snap/selection text.
  clearAuthoringAnnouncement: () => void
  reportWallDraw?: (note: string | undefined) => void
  // The registered tool's handlers, read at event time; empty under a built-in tool.
  activeTool: () => ToolPointerHandlers
}

type HeldPointerHandlers = Pick<
  PlanDragHandlers,
  'isHeld' | 'onPointerCancel' | 'onLostPointerCapture' | 'onHeldPointerLeave'
>

// The drags that run on the plan gesture. At most one of them has a pointer at a time.
function planDrags(sources: PointerSources): readonly HeldPointerHandlers[] {
  return [
    sources.wallEditing,
    sources.elementHandles,
    sources.openingResizing,
    sources.openingEditing,
    sources.furnitureEditing,
    sources.stairEditing,
    sources.selectionMove,
    sources.underlayMove,
    sources.interaction,
    sources.selection,
  ]
}

// The select-tool grabs, in priority order: a handle of the selected element comes
// first, an opening jamb resize beats an opening move, either beats a furniture move,
// and a stair move sits last, under the furniture that paints over it.
function entityPointerDown(
  sources: PointerSources,
  event: PointerEvent<HTMLCanvasElement>,
): boolean {
  return (
    sources.elementHandles.onPointerDown(event) ||
    sources.openingResizing.onPointerDown(event) ||
    sources.openingEditing.onPointerDown(event) ||
    sources.furnitureEditing.onPointerDown(event) ||
    sources.stairEditing.onPointerDown(event)
  )
}

function entityPointerMove(
  sources: PointerSources,
  event: PointerEvent<HTMLCanvasElement>,
): boolean {
  return (
    sources.elementHandles.onPointerMove(event) ||
    sources.openingResizing.onPointerMove(event) ||
    sources.openingEditing.onPointerMove(event) ||
    sources.furnitureEditing.onPointerMove(event) ||
    sources.stairEditing.onPointerMove(event)
  )
}

// The pointer-down chain. A pan consumes the press first, and a press that is not primary goes
// no further. Then an endpoint, opening, or move grab consumes it; otherwise calibration, the wall
// and dimension tools, the place-opening and place-furniture tools, and the selection each see it,
// every one inert under the others' tool.
function composedPointerDown(
  sources: PointerSources,
  event: PointerEvent<HTMLCanvasElement>,
): void {
  const { controls, wallEditing, selectionMove, calibration, interaction } = sources
  const { dimensionTool, openingPlacement, furniturePlacement, selection } = sources
  // A click with no move first (a touch tap, a still mouse) must not leave a stale
  // "Candidate at ..." in the live region over a refusal such as "Add a floor above
  // to place stairs", so clear it before any handler claims the press.
  sources.clearAuthoringAnnouncement()
  if (controls.onPanPointerDown(event) || !isPrimaryPress(event)) return
  if (wallEditing.onPointerDown(event)) return
  if (entityPointerDown(sources, event) || selectionMove.onPointerDown(event)) return
  if (sources.underlayMove.onPointerDown(event)) return
  calibration.onPointerDown(event)
  interaction.onPointerDown(event, sources.reportWallDraw)
  dimensionTool.onPointerDown(event)
  openingPlacement.onPointerDown(event)
  furniturePlacement.onPointerDown(event)
  sources.stairPlacement.onPointerDown(event)
  selection.onPointerDown(event)
  sources.activeTool().onPointerDown?.(event)
}

function composedPointerMove(
  sources: PointerSources,
  event: PointerEvent<HTMLCanvasElement>,
): void {
  const { controls, wallEditing, selectionMove, calibration, interaction } = sources
  const { dimensionTool, furniturePlacement, selection, hover } = sources
  // A pointer move supersedes any standing keyboard-authoring announcement, so a
  // fresh snap or selection reads in the live region rather than the last
  // "Wall vertex dropped". No-op (a stable empty set) when nothing is standing.
  sources.clearAuthoringAnnouncement()
  // Runs before the guards: hover self-gates on event.buttons, so the highlight
  // always updates regardless of which handler below claims the rest of the move.
  hover.onPointerMove(event)
  // Self-gates on a single selected wall under the select tool, so it can run
  // alongside hover without claiming the move; previews the option of the hovered face.
  sources.wallFaceHighlight.onPointerMove(event)
  // The placement ghost tracks the cursor; it self-gates on the place-furniture tool.
  furniturePlacement.onPointerMove(event)
  if (controls.onPanPointerMove(event) || wallEditing.onPointerMove(event)) return
  if (entityPointerMove(sources, event) || selectionMove.onPointerMove(event)) return
  if (sources.underlayMove.onPointerMove(event)) return
  calibration.onPointerMove(event)
  interaction.onPointerMove(event)
  dimensionTool.onPointerMove(event)
  selection.onPointerMove(event)
  sources.activeTool().onPointerMove?.(event)
}

function composedPointerUp(sources: PointerSources, event: PointerEvent<HTMLCanvasElement>): void {
  const { controls, wallEditing, openingResizing, openingEditing, selectionMove } = sources
  controls.onPanPointerUp(event)
  wallEditing.onPointerUp(event)
  sources.elementHandles.onPointerUp(event)
  openingResizing.onPointerUp(event)
  openingEditing.onPointerUp(event)
  sources.furnitureEditing.onPointerUp(event)
  sources.stairEditing.onPointerUp(event)
  sources.interaction.onPointerUp(event, sources.reportWallDraw)
  if (selectionMove.onPointerUp(event) || sources.underlayMove.onPointerUp(event)) return
  sources.selection.onPointerUp(event)
  sources.activeTool().onPointerUp?.(event)
}

function composedPointerCancel(
  sources: PointerSources,
  event: PointerEvent<HTMLCanvasElement>,
): void {
  sources.controls.onPanPointerCancel(event)
  planDrags(sources).forEach((drag) => drag.onPointerCancel(event))
  sources.activeTool().onPointerCancel?.(event)
}

// Clear the wall-tool, dimension-tool, and calibration cursors on leave.
function composedPointerLeave(sources: PointerSources): void {
  sources.interaction.onPointerLeave()
  sources.dimensionTool.onPointerLeave()
  sources.calibration.onPointerLeave()
  sources.hover.onPointerLeave()
  sources.wallFaceHighlight.onPointerLeave()
  sources.activeTool().onPointerLeave?.()
}

/**
 * A pan gesture takes top priority. A press that is not primary goes no further. Next, an
 * endpoint-drag grab, a grab of a handle of the selected element, an opening jamb resize grab, an
 * opening footprint grab, a furniture grab, a stair grab, or a press on the already-selected
 * entities (all only possible under the select tool) keeps the pointer from the marquee and the pan.
 * A body grab (opening, furniture, stair, selection, or underlay move) released before it
 * becomes a drag is sent to the selection as a click; a handle grab released that way does nothing.
 * The resize grab sits above the footprint grab so a press on a jamb handle resizes rather than
 * moves, and the selection move-drag sits beneath them and above the marquee. The calibration
 * interaction runs next but is inert unless the calibrate tool is active. Otherwise the wall tool,
 * the place-opening tool, the place-furniture tool, and the select-tool selection all see the
 * pointer, each inert under the others' tool. The registered active tool runs last and is skipped
 * when an earlier member claims the event.
 */
export function composePointerHandlers(sources: PointerSources): ComposedPointerHandlers {
  return {
    onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => composedPointerDown(sources, event),
    onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => composedPointerMove(sources, event),
    onPointerUp: (event: PointerEvent<HTMLCanvasElement>) => composedPointerUp(sources, event),
    onPointerCancel: (event) => composedPointerCancel(sources, event),
    onDoubleClick: () => {
      sources.interaction.onDoubleClick()
      sources.activeTool().onDoubleClick?.()
    },
    onLostPointerCapture: (event) => {
      sources.controls.onPanLostPointerCapture(event)
      planDrags(sources).forEach((drag) => drag.onLostPointerCapture(event))
    },
    onPointerLeave: () => composedPointerLeave(sources),
    onHeldPointerLeave: (event) =>
      planDrags(sources).forEach((drag) => drag.onHeldPointerLeave(event)),
  }
}

/**
 * Cancels, with no commit, the pan or drag whose own pointer presses again: that press proves
 * that its release was lost. A pan or drag of another pointer ignores the press.
 */
function cancelDragWithLostRelease(
  sources: PointerSources,
  press: PointerEvent<HTMLCanvasElement>,
): void {
  sources.controls.onPanPointerCancel(press)
  planDrags(sources).forEach((drag) => drag.onPointerCancel(press))
}

/**
 * The composed handlers, refusing a press while a pan or drag has a pointer. One at a time acts
 * on the plan, so a second finger cannot start another one or use a tool.
 */
export function oneDragAtATime(sources: PointerSources): ComposedPointerHandlers {
  const composed = composePointerHandlers(sources)
  const isDragHeld = () =>
    sources.controls.isPanHeld() || planDrags(sources).some((drag) => drag.isHeld())
  return {
    ...composed,
    onPointerDown: (event) => {
      cancelDragWithLostRelease(sources, event)
      if (!isDragHeld()) composed.onPointerDown(event)
    },
  }
}
