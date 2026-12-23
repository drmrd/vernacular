import type { OpeningSceneNode, SceneGraph, UnitPreferences } from '../../core'
import type { EditorSession, SelectionStore } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import type { DrawableOpening } from './draw-opening'
import { toDrawableOpenings } from './drawable-openings'
import { singleSelectedOpening } from './selected-opening'
import { useOpeningTool } from './opening-tool-context'
import { useOpeningEditing } from './use-opening-editing'
import { useOpeningPlacement, type OpeningPlacement } from './use-opening-placement'
import { useOpeningResizing, type OpeningResizing } from './use-opening-resizing'
import type { PlanDragHandlers } from './use-plan-drag'
import type { Viewport } from './viewport'

export interface OpeningLayerDeps {
  session: EditorSession
  graph: SceneGraph
  tool: ToolId
  viewport: Viewport
  selectedIds: ReadonlySet<string>
  preferences: UnitPreferences
  selection: SelectionStore
  /** A change of the active floor discards a drag in progress. */
  activeFloorId: string | null
}

export interface OpeningLayer {
  drawables: readonly DrawableOpening[]
  editing: PlanDragHandlers
  resizing: OpeningResizing
  placement: OpeningPlacement
  // The single selected opening whose jamb resize handles paint, or null when none is.
  selectedOpening: OpeningSceneNode | null
}

/**
 * Bundles the opening concerns the plan controller threads in: the drawable
 * openings for the redraw, the footprint-drag editing (select tool), and the
 * type-driven placement (place-opening tool). Reads the active placement type
 * from the shared opening-tool context. Keeps the controller within the
 * function-length budget; glue like the layer it parallels.
 */
export function useOpeningLayer({
  session,
  graph,
  tool,
  viewport,
  selectedIds,
  preferences,
  selection,
  activeFloorId,
}: OpeningLayerDeps): OpeningLayer {
  const { placementType } = useOpeningTool()
  const selectedOpening = singleSelectedOpening(tool, selectedIds, graph)
  const scope = { tool, activeFloorId }
  const editing = useOpeningEditing({ session, selectedOpening, viewport, scope })
  const resizing = useOpeningResizing({
    session,
    selectedOpening,
    graph,
    viewport,
    preferences,
    scope,
  })
  const placement = useOpeningPlacement({
    session,
    graph,
    tool,
    viewport,
    placementType,
    selection,
  })
  const drawables = toDrawableOpenings(graph.openings, selectedIds)
  return { drawables, editing, resizing, placement, selectedOpening }
}
