import type { PointerEvent } from 'react'
import type { ToolPointerHandlers } from '../tools/tool-entry'
import type { DimensionTool } from './use-dimension-tool'
import type { ElementHandleEditing } from './use-element-handles'
import type { OpeningEditing } from './use-opening-editing'
import type { OpeningPlacement } from './use-opening-placement'
import type { OpeningResizing } from './use-opening-resizing'
import type { PlanHover } from './use-plan-hover'
import type { PlanInteraction } from './use-plan-interaction'
import type { PlanSelection } from './use-plan-selection'
import type { PlanUnderlayLayer } from './use-underlay'
import type { FurnitureEditing } from './use-furniture-editing'
import type { FurniturePlacementHandlers } from './use-furniture-layer'
import type { StairEditing } from './use-stair-editing'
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
  onDoubleClick: () => void
  onPointerLeave: () => void
}

export interface PointerSources {
  controls: ViewportControls
  wallEditing: WallEditing
  elementHandles: ElementHandleEditing
  openingResizing: OpeningResizing
  openingEditing: OpeningEditing
  furnitureEditing: FurnitureEditing
  stairEditing: StairEditing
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

// The pointer-down chain: a pan or endpoint/opening/move grab consumes the press;
// otherwise calibration, the wall/dimension tools, the place-opening and
// place-furniture tools, and the selection each see it, every one inert under the
// others' tool.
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
  if (controls.onPanPointerDown(event) || wallEditing.onPointerDown(event)) return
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
  // alongside hover without claiming the move; previews the hovered face's A/B chip.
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
  sources.elementHandles.onPointerCancel(event)
  sources.interaction.onPointerCancel()
  sources.underlayMove.onPointerCancel(event)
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
 * A pan gesture takes top priority. Next, an endpoint-drag grab, a grab of a handle
 * of the selected element, an opening jamb resize grab, an opening footprint grab, a
 * furniture grab, a stair grab, or a press on the already-selected entities (all only
 * possible under the select tool) consumes the pointer so it does not also start a
 * marquee or click selection; the resize grab sits above the footprint grab so a press
 * on a jamb handle resizes rather than moves, and the selection move-drag sits beneath
 * them and above the marquee. The calibration
 * interaction runs next but is inert unless the calibrate tool is active. Otherwise
 * the wall tool, the place-opening tool, the place-furniture tool, and the
 * select-tool selection all see the pointer, each inert under the others' tool. The
 * registered active tool runs last and is skipped when an earlier member claims the
 * event.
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
    onPointerLeave: () => composedPointerLeave(sources),
  }
}
