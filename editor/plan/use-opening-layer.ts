import { useMemo } from 'react'
import {
  openingStoneStatesOfGraph,
  type OpeningSceneNode,
  type SceneGraph,
  type UnitPreferences,
} from '../../core'
import { useProjectPaint, type EditorSession, type SelectionStore } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import type { DrawableOpening } from './draw-opening'
import { toDrawableOpenings } from './drawable-openings'
import type { ClickTargetAt } from './plan-click-target'
import { singleSelectedOpening } from './selected-opening'
import { useOpeningTool } from './opening-tool-context'
import { useOpeningEditing } from './use-opening-editing'
import { useOpeningPlacement, type OpeningPlacement } from './use-opening-placement'
import { useOpeningResizing, type OpeningResizing } from './use-opening-resizing'
import type { PlanDragHandlers } from './use-plan-drag'
import type { PlanSelection } from './use-plan-selection'
import type { Viewport } from './viewport'

export interface OpeningLayerDeps {
  session: EditorSession
  graph: SceneGraph
  /** The graph narrowed to the active edit layer, which the opening to edit comes from. */
  selectableGraph: SceneGraph
  /** The element that a click at a point selects. */
  clickTargetAt: ClickTargetAt
  /** Acts on a press that is released before it becomes a drag. */
  clickAt: PlanSelection['clickAt']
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
export function useOpeningLayer(deps: OpeningLayerDeps): OpeningLayer {
  const { session, graph, tool, viewport, selectedIds, preferences, selection } = deps
  const { placementType } = useOpeningTool()
  const selectedOpening = singleSelectedOpening(tool, selectedIds, deps.selectableGraph)
  const scope = { tool, activeFloorId: deps.activeFloorId }
  const editing = useOpeningEditing({ ...deps, selectedOpening, scope })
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
  const paint = useProjectPaint()
  const stones = useMemo(() => openingStoneStatesOfGraph(graph, paint), [graph, paint])
  const drawables = toDrawableOpenings(graph.openings, selectedIds, stones)
  return { drawables, editing, resizing, placement, selectedOpening }
}
