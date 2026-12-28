/* eslint-disable max-lines -- the cohesive plan-editing controller seam: it resolves every plan hook (pan/zoom, wall, opening, furniture, selection, underlay) and flattens them into the scene and pointer handlers in one place. Splitting the controller across files would scatter the single binding point this module defines. */
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  floorUnderlayTracePoints,
  FURNITURE_KIND_ID,
  sceneGraphForFloor,
  type OutdoorFace,
  type Point,
  type SceneGraph,
  type UnitPreferences,
  type UnitSystem,
  type WallSceneNode,
} from '../../core'
import {
  createClipboardStore,
  dropMarkedText,
  useActiveFloorId,
  useEditorSession,
  useSceneGraph,
  useSelection,
  useSelectionIds,
  type ClipboardStore,
  type SelectionStore,
} from '../../bridge'
import { useNotifications, useTheme } from '../design-system'
import { useActiveTool, type ToolId } from '../tools/active-tool-context'
import { useActiveEditLayer, type EditLayer } from '../tools/edit-layer-context'
import { useToolRegistry } from '../tools/tool-registry-context'
import type { ToolPointerHandlers } from '../tools/tool-entry'
import { ActiveToolPointerHost } from './active-tool-pointer-host'
import { catchDistanceMm } from './catch-distance'
import { isOnLayer, scopeSceneToLayer } from './edit-layer-scope'
import { useElementKinds } from './element-kinds-context'
import { endFocusedEntry } from './end-focused-entry'
import { planClickTarget } from './plan-click-target'
import { planCursor } from './plan-cursor'
import { DEFAULT_PLAN_PALETTE, resolvePlanPalette, type PlanPalette } from './plan-palette'
import type { DrawableDimension } from './draw-dimension'
import type { DragReadout } from './drag-readout'
import { toDrawableDimensions } from './drawable-dimensions'
import { singleSelectedWall } from './selected-wall'
import { oneDragAtATime, type ComposedPointerHandlers } from './compose-pointer-handlers'
import { useDimensionTool, type DimensionTool } from './use-dimension-tool'
import { useElementHandles, type ElementHandleEditing } from './use-element-handles'
import { useFurnitureLayer, type FurnitureLayer } from './use-furniture-layer'
import type { PlanDragHandlers } from './use-plan-drag'
import type { CanvasPointerEvent } from './use-plan-gesture'
import { useOpeningLayer, type OpeningLayer } from './use-opening-layer'
import {
  usePlanInteraction,
  type PlanInteraction,
  type PlanInteractionDeps,
} from './use-plan-interaction'
import { usePlanUnderlayLayer, type PlanUnderlayLayer } from './use-underlay'
import { useSnapPreferences } from './snap-preferences-context'
import { isSnapKindEnabled } from './snap-preferences'
import { PlanOverlay, type PlanOverlayProps } from './plan-overlay'
import { usePlanHover, type PlanHover } from './use-plan-hover'
import {
  useWallFacePlanHighlight,
  type WallFacePlanHighlight,
} from './use-wall-face-plan-highlight'
import { usePlanSelection, type PlanSelection } from './use-plan-selection'
import { hiddenPlanNodeIds } from './hidden-plan-nodes'
import { nodeIdsOfKeys } from './node-ids-of-keys'
import { useElementPrimitives } from './use-element-primitives'
import { useStoryWallFaces } from './use-story-outdoor-faces'
import { useSurfacePaintLayer } from './use-surface-paint-layer'
import type { StoryWallFaces } from './wall-face-finish'
import { useRoomFillColors } from './use-room-fill-colors'
import { useSelectionKeyboard } from './use-selection-keyboard'
import { usePlanAuthoring, type PlanAuthoringResult } from './use-plan-authoring'
import { useOpeningTool, useRetireStaleRefusal } from './opening-tool-context'
import { useFurniturePlacement } from './furniture-placement-context'
import { useSelectionMove, type SelectionMove } from './use-selection-move'
import { useUnderlayMove, type UnderlayMove } from './use-underlay-move'
import { useWallEditing, type WallEditing } from './use-wall-editing'
import { useWallRun } from './use-wall-run'
import { useStairEditing } from './use-stair-editing'
import { useStairPlacement, type StairPlacement } from './use-stair-placement'
import { singleSelectedStair } from './selected-stair'
import { eventToWorld } from './plan-pointer'
import {
  useFitToContent,
  useViewportControls,
  type ViewportControls,
} from './use-viewport-controls'
import {
  scopeSceneToShownAnnotations,
  usePlanRedraw,
  type CanvasRef,
  type PlanScene,
} from './plan-scene'
import { useViewOverlay } from '../viewport/view-overlay-context'
import { type Viewport, type ViewportSize } from './viewport'
import { useViewport } from './viewport-context'
import { MIN_PLAN_STAGE_HEIGHT, MIN_PLAN_STAGE_WIDTH } from './plan-stage-size'
import { usePlanStageSize } from './use-plan-stage-size'
import { useReportPointer } from './pointer-readout'

// A project-level unit-preferences store is later work; this slice picks the
// default preferences for the project's units (see the slice deferrals).
const PREFERENCES_BY_UNITS: Record<UnitSystem, UnitPreferences> = {
  metric: DEFAULT_METRIC_PREFERENCES,
  imperial: DEFAULT_IMPERIAL_PREFERENCES,
}

// One list for every render, so that the pointer handler keeps its identity.
const NO_OUTDOOR_FACES: readonly OutdoorFace[] = []

interface PlanLayers {
  graph: SceneGraph
  // The graph the DOM overlay reads, with annotations the view toggles hide removed.
  overlayGraph: SceneGraph
  // The whole building's graph, which numbers each element's overlay label.
  buildingGraph: SceneGraph
  // From the same graph as the walls, so a face always belongs to a drawn wall.
  outdoor: StoryWallFaces | null
  tool: ToolId
  layer: EditLayer
  selectedIds: ReadonlySet<string>
  selectedWall: WallSceneNode | null
  viewport: Viewport
  stageSize: ViewportSize
  preferences: UnitPreferences
  northBearing: number | undefined
  selection: SelectionStore
  interaction: PlanInteraction
  dimensionTool: DimensionTool
  dimensions: readonly DrawableDimension[]
  planSelection: PlanSelection
  planHover: PlanHover
  wallFaceHighlight: WallFacePlanHighlight
  selectionMove: SelectionMove
  underlayMove: UnderlayMove
  wallEditing: WallEditing
  elementHandles: ElementHandleEditing
  controls: ViewportControls
  underlayLayer: PlanUnderlayLayer
  openingLayer: OpeningLayer
  furnitureLayer: FurnitureLayer
  stairPlacement: StairPlacement
  stairEditing: PlanDragHandlers
  authoring: PlanAuthoringResult
  elementPrimitives: PlanScene['elementPrimitives']
  hiddenNodeIds: ReadonlySet<string>
  selectedNodeIds: ReadonlySet<string>
  hoveredNodeIds: ReadonlySet<string>
}

/**
 * Flattens the resolved hooks into the draw-meaningful scene leaves the redraw
 * depends on. A transform with no hooks of its own (the underlay leaf reads the
 * live drag state of the move hook) so the effect lists each leaf instead of
 * the per-render hook-result objects. The endpoint drag and the wall tool
 * never preview at once, so a single resolved preview leaf covers both.
 */
function buildPlanScene(
  inputs: PlanLayers,
  surfacePaint: PlanScene['surfacePaint'],
  roomFillColors: PlanScene['roomFillColors'],
): PlanScene {
  const { graph, interaction, dimensionTool, planSelection } = inputs
  const { wallEditing, underlayLayer, openingLayer, furnitureLayer } = inputs
  const guide = wallEditing.preview ?? dimensionTool.preview
  return {
    walls: graph.walls,
    rooms: graph.rooms,
    selectedIds: inputs.selectedIds,
    selectedNodeIds: inputs.selectedNodeIds,
    hoveredNodeIds: inputs.hoveredNodeIds,
    hoveredId: inputs.planHover.hoveredId,
    // The endpoint drag, the wall tool, and the dimension tool never preview at
    // once (each gated on its own tool), so one resolved preview leaf covers all.
    preview: guide ? { ...guide, fullLengthGuide: true } : interaction.preview,
    snap: interaction.snap,
    marquee: planSelection.marquee,
    endpointHandles: inputs.selectedWall,
    openingResizeHandles: openingLayer.selectedOpening,
    elementHandles: inputs.elementHandles.points,
    viewport: inputs.viewport,
    size: inputs.stageSize,
    preferences: inputs.preferences,
    underlays: underlayLayer.underlays,
    openings: openingLayer.drawables,
    furniture: furnitureLayer.drawables,
    dimensions: inputs.dimensions,
    stairs: graph.stairs,
    calibration: underlayLayer.calibration.calibration,
    ghost: interaction.ghost.length > 0 ? interaction.ghost : inputs.selectionMove.ghost,
    surfacePaint,
    roomFillColors,
    elementPrimitives: inputs.elementPrimitives,
  }
}

type ToolHandlersRef = RefObject<ToolPointerHandlers>

interface PlanController {
  cursor: string
  pointerHandlers: ComposedPointerHandlers
  overlay: PlanOverlayProps
}

/**
 * Builds the wall-tool interaction deps, spreading trace points in only when
 * trace mode produced some so the field stays absent under
 * exactOptionalPropertyTypes when off.
 */
function planInteractionDeps(
  base: Omit<PlanInteractionDeps, 'walls' | 'tracePoints'>,
  graph: SceneGraph,
  traceEnabled: boolean,
): PlanInteractionDeps {
  const tracePoints = floorUnderlayTracePoints(graph, traceEnabled)
  return { ...base, walls: graph.walls, ...(tracePoints ? { tracePoints } : {}) }
}

/**
 * The in-app clipboard backing copy/cut/paste; created once and held for the
 * session, mirroring the bridge-owned selection store (it stays outside undo).
 * The ref starts null and is lazily filled on first render, so the store is
 * never rebuilt on a re-render; the returned value is non-null from here on.
 */
function useClipboardStore(): ClipboardStore {
  const clipboardRef = useRef<ClipboardStore | null>(null)
  clipboardRef.current ??= createClipboardStore()
  return clipboardRef.current
}

/** The scene graph narrowed to the active floor, so downstream layers see only it. */
function useActiveFloorGraph(): SceneGraph {
  const fullGraph = useSceneGraph()
  const floorId = useActiveFloorId()
  return useMemo(() => sceneGraphForFloor(fullGraph, floorId), [fullGraph, floorId])
}

/**
 * Resolves all the plan-editing hooks (pan/zoom, wall tool, hit-test selection,
 * endpoint-drag wall editing, underlay layer, calibration, opening layer) plus the
 * active unit preferences into the flat layer set the scene and pointer handlers
 * consume. The pure decision logic lives in the tested modules; this binds them to
 * the session, selection, active tool, and viewport.
 */
// eslint-disable-next-line max-lines-per-function -- one resolved hook per line reads clearer than merging unrelated hook calls; none can share a line within print-width.
function usePlanLayers(canvasRef: CanvasRef, traceEnabled: boolean): PlanLayers {
  const session = useEditorSession()
  const graph = useActiveFloorGraph()
  const outdoor = useStoryWallFaces(graph)
  const buildingGraph = useSceneGraph()
  const activeFloorId = useActiveFloorId()
  const selection = useSelection()
  const { tool } = useActiveTool()
  const { layer } = useActiveEditLayer()
  const { viewport, setViewport, stageSize } = useViewport()
  const viewOverlay = useViewOverlay()
  const selectedIds = useSelectionIds()
  const preferences = PREFERENCES_BY_UNITS[session.getProject().meta.units]
  const northBearing = session.getProject().site?.northBearing
  const furniture =
    session.getProject().floors.find((floor) => floor.id === activeFloorId)?.furniture ?? []
  // The full graph still renders every layer; selection, hover, drags, and handles read
  // a copy narrowed to the active edit layer so off-layer elements stay visible but
  // inert. The 'all' layer returns the graph unchanged, preserving today's behavior.
  const selectableGraph = useMemo(() => scopeSceneToLayer(graph, layer), [graph, layer])
  const selectedWall = singleSelectedWall(tool, selectedIds, selectableGraph)
  const wallRun = useWallRun({ session, tool, activeFloorId })
  const base = { session, tool, viewport, activeFloorId, wallRun }
  const deps = planInteractionDeps(base, graph, traceEnabled)
  const interaction = usePlanInteraction(deps)
  const dimensionTool = useDimensionTool({ session, tool, viewport, activeFloorId })
  const kinds = useElementKinds()
  const elementPrimitives = useElementPrimitives(kinds)
  // Only nodes of the drawn floor's graph are marked: a lower-floor roof seen from above is not.
  const planSelectedNodeIds = useMemo(() => nodeIdsOfKeys(graph, selectedIds), [graph, selectedIds])
  const hiddenNodeIds = useMemo(
    () => hiddenPlanNodeIds({ graph, primitives: elementPrimitives, overlay: viewOverlay }),
    [graph, elementPrimitives, viewOverlay],
  )
  const catchMm = catchDistanceMm(viewport)
  const clickTargetAt = (world: Point) =>
    planClickTarget({ graph: selectableGraph, kinds, hiddenNodeIds }, world, catchMm)
  const planSelection = usePlanSelection({
    graph: selectableGraph,
    selection,
    tool,
    viewport,
    setViewport,
    hiddenNodeIds,
  })
  const planHover = usePlanHover({
    graph: selectableGraph,
    selectedIds,
    tool,
    viewport,
    hiddenNodeIds,
  })
  // A local primitive gives the memo below a stable dependency.
  const hoveredId = planHover.hoveredId
  const planHoveredNodeIds = useMemo(
    () => nodeIdsOfKeys(graph, hoveredId === undefined ? [] : [hoveredId]),
    [graph, hoveredId],
  )
  const wallFaceHighlight = useWallFacePlanHighlight({
    selectedWall,
    outdoorFaces: outdoor?.faces ?? NO_OUTDOOR_FACES,
    tool,
    viewport,
  })
  const selectionMove = useSelectionMove({
    session,
    graph: selectableGraph,
    layer,
    selectedIds,
    tool,
    viewport,
    hiddenNodeIds,
    preferences,
    activeFloorId,
    clickAt: planSelection.clickAt,
  })
  const underlayMove = useUnderlayMove({
    session,
    graph: selectableGraph,
    clickTargetAt,
    clickAt: planSelection.clickAt,
    selectedIds,
    tool,
    viewport,
    activeFloorId,
  })
  const clipboard = useClipboardStore()
  useSelectionKeyboard({
    session,
    selection,
    clipboard,
    tool,
    activeFloorId,
  })
  const { placementType } = useOpeningTool()
  const { armed, rotation } = useFurniturePlacement()
  const authoring = usePlanAuthoring({
    session,
    selection,
    tool,
    activeFloorId,
    wallRun,
    graph,
    placementType,
    armed,
    rotation,
  })
  // Every member is a stable reference: the memoized active-floor graph (not the overlay graph),
  // the floor id, the selection store's own set, and the authoring state's candidate.
  useRetireStaleRefusal({
    tool,
    sceneGraph: graph,
    activeFloorId,
    selectedIds,
    candidate: authoring.candidate,
  })
  const wallEditing = useWallEditing({
    session,
    selectedWall,
    walls: graph.walls,
    viewport,
    preferences,
    scope: { tool, activeFloorId },
  })
  const elementHandles = useElementHandles({ session, tool, viewport, activeFloorId })
  const controls = useViewportControls(canvasRef, setViewport)
  useFitToContent({ graph, kinds, size: stageSize }, setViewport)
  // A calibration that cannot commit reports through the shell's notifications rather
  // than dropping the second click in silence.
  const { error } = useNotifications()
  const underlayLayer = usePlanUnderlayLayer({
    session,
    graph,
    tool,
    viewport,
    activeFloorId,
    notify: error,
  })
  const openingLayer = useOpeningLayer({
    session,
    graph,
    selectableGraph,
    clickTargetAt,
    clickAt: planSelection.clickAt,
    tool,
    viewport,
    selectedIds,
    preferences,
    selection,
    activeFloorId,
  })
  const furnitureLayer = useFurnitureLayer({
    session,
    tool,
    viewport,
    activeFloorId,
    furniture,
    selectable: isOnLayer(FURNITURE_KIND_ID, layer) ? furniture : [],
    clickTargetAt,
    clickAt: planSelection.clickAt,
    selectedIds,
    selection,
  })
  const stairPlacement = useStairPlacement({ session, tool, viewport, activeFloorId, selection })
  const stairEditing = useStairEditing({
    session,
    selectedStair: singleSelectedStair(tool, selectedIds, selectableGraph.stairs),
    clickTargetAt,
    clickAt: planSelection.clickAt,
    viewport,
    scope: { tool, activeFloorId },
  })
  return {
    graph,
    overlayGraph: scopeSceneToShownAnnotations(graph, viewOverlay),
    buildingGraph,
    outdoor,
    tool,
    layer,
    selectedIds,
    selectedWall,
    viewport,
    stageSize,
    preferences,
    northBearing,
    selection,
    interaction,
    dimensionTool,
    dimensions: toDrawableDimensions(graph.dimensions, selectedIds),
    planSelection,
    planHover,
    wallFaceHighlight,
    selectionMove,
    underlayMove,
    wallEditing,
    elementHandles,
    controls,
    underlayLayer,
    openingLayer,
    furnitureLayer,
    stairPlacement,
    stairEditing,
    authoring,
    elementPrimitives,
    hiddenNodeIds,
    selectedNodeIds: planSelectedNodeIds,
    hoveredNodeIds: planHoveredNodeIds,
  }
}

/**
 * Resolves the canvas palette from the design-system tokens on the document root.
 * A canvas cannot read CSS custom properties, so the shell reads them once and
 * threads them into drawPlan. Re-resolved whenever the resolved theme changes, so a
 * theme switch repaints the canvas in the new palette.
 */
function usePlanPalette(canvasRef: CanvasRef): PlanPalette {
  const { resolved } = useTheme()
  const [palette, setPalette] = useState<PlanPalette>(DEFAULT_PLAN_PALETTE)
  useEffect(() => {
    // Read from the canvas element, which sits inside the design-system theme wrapper,
    // so the resolver picks up the active theme's tokens. data-theme lives on that
    // wrapper, not the document root, so reading the document root would always return
    // the light palette. Fall back to the document root before the canvas mounts.
    const readRoot = canvasRef.current ?? document.documentElement
    // `resolved` is listed as the repaint signal so a theme switch re-resolves the
    // palette; the resolver reads the live tokens off the themed canvas element.
    setPalette(
      resolvePlanPalette((name) => getComputedStyle(readRoot).getPropertyValue(name).trim()),
    )
  }, [resolved, canvasRef])
  return palette
}

/**
 * Builds the overlay props from the resolved layers and the live readout. The
 * authoring candidate and announcement come straight from usePlanAuthoring; the
 * overlay gates the candidate marker on the active tool so it stays absent at rest.
 * A pure transform kept out of usePlanController so that hook body stays lean.
 */
function buildOverlayProps(layers: PlanLayers, readout: DragReadout | undefined): PlanOverlayProps {
  const { interaction } = layers
  return {
    viewport: layers.viewport,
    // Narrowed by the view toggles, so the measurement chips and their focusable
    // proxies come and go with the dimension pass on the canvas beneath them.
    graph: layers.overlayGraph,
    buildingGraph: layers.buildingGraph,
    hiddenNodeIds: layers.hiddenNodeIds,
    selectedIds: layers.selectedIds,
    selection: layers.selection,
    preferences: layers.preferences,
    snap: interaction.snap,
    tool: layers.tool,
    layer: layers.layer,
    authoringCandidate: layers.authoring.candidate,
    authoringAnnouncement: layers.authoring.announcement,
    wallNotice: layers.authoring.wallNotice,
    northBearing: layers.northBearing,
    handleTarget: layers.elementHandles.target,
    ...(interaction.preview ? { preview: interaction.preview } : {}),
    ...(readout ? { readout } : {}),
  }
}

/**
 * Composes the resolved plan layers into the redraw, the canvas cursor, and the
 * pointer handlers. The wall-drawing end-to-end spec validates the drawing,
 * since jsdom has no 2D Canvas.
 */
function usePlanController(canvasRef: CanvasRef, handlersRef: ToolHandlersRef): PlanController {
  const prefs = useSnapPreferences()
  const traceEnabled = prefs.enabled && isSnapKindEnabled(prefs, 'trace')
  const layers = usePlanLayers(canvasRef, traceEnabled)
  const surfacePaint = useSurfacePaintLayer(layers.outdoor)
  const roomFillColors = useRoomFillColors(layers.graph.rooms)
  const palette = usePlanPalette(canvasRef)
  const toolRegistry = useToolRegistry()
  usePlanRedraw(canvasRef, buildPlanScene(layers, surfacePaint, roomFillColors), palette)
  const { controls, wallEditing, interaction, dimensionTool, planSelection } = layers
  const { underlayLayer, openingLayer, selectionMove, underlayMove } = layers
  // The overlay readout pill draws from the move drag, the wall-endpoint drag, or
  // the opening jamb resize. Only one drag is ever live, so `??` is merely tidy here.
  const readout = selectionMove.readout ?? wallEditing.readout ?? openingLayer.resizing.readout
  return {
    cursor: planCursor(toolRegistry.tool(layers.tool), controls.panning || planSelection.panning),
    pointerHandlers: oneDragAtATime({
      controls,
      wallEditing,
      elementHandles: layers.elementHandles,
      openingResizing: openingLayer.resizing,
      openingEditing: openingLayer.editing,
      furnitureEditing: layers.furnitureLayer.editing,
      stairEditing: layers.stairEditing,
      selectionMove,
      underlayMove,
      interaction,
      dimensionTool,
      calibration: underlayLayer.calibration,
      selection: planSelection,
      openingPlacement: openingLayer.placement,
      furniturePlacement: layers.furnitureLayer.placement,
      stairPlacement: layers.stairPlacement,
      hover: layers.planHover,
      wallFaceHighlight: layers.wallFaceHighlight,
      reportWallDraw: layers.authoring.reportWallDraw,
      clearAuthoringAnnouncement: layers.authoring.clearAnnouncement,
      activeTool: () => handlersRef.current,
    }),
    overlay: buildOverlayProps(layers, readout),
  }
}

// Keyed by the tool id, so a tool switch remounts the host, which installs the new
// tool's handlers (empty only when the new tool has none).
function ActiveToolPointerSlot({ handlersRef }: { readonly handlersRef: ToolHandlersRef }) {
  const { tool } = useActiveTool()
  const entry = useToolRegistry().tool(tool)
  return <ActiveToolPointerHost key={tool} entry={entry} handlersRef={handlersRef} />
}

/**
 * The canvas handlers, where a move and a leave also report the cursor's world point to the
 * status-bar readout, and a press first applies the entry of the focused field.
 */
function useReportedPointer(pointerHandlers: ComposedPointerHandlers, viewport: Viewport) {
  const reportPointer = useReportPointer()
  const { onPointerDown, onPointerMove, onPointerLeave, onHeldPointerLeave, ...handlers } =
    pointerHandlers
  return {
    ...handlers,
    onPointerDown: (event: CanvasPointerEvent) => {
      endFocusedEntry()
      onPointerDown(event)
    },
    onPointerMove: (event: CanvasPointerEvent) => {
      reportPointer(eventToWorld(event, viewport))
      onPointerMove(event)
    },
    onPointerLeave: (event: CanvasPointerEvent) => {
      onHeldPointerLeave(event)
      reportPointer(null)
      onPointerLeave()
    },
  }
}

/**
 * The 2D plan editing surface: the Canvas-and-pointer glue binding the tested pure
 * pieces (viewport projection, pan/zoom, grid, rulers, wall tool, hit testing,
 * drawing) to React, the session, the selection store, and the active tool. The
 * wall-drawing end-to-end spec validates the drawing, since jsdom has no 2D Canvas.
 */
export function PlanView() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const { stageSize } = useViewport()
  usePlanStageSize(stageRef)
  const activeToolHandlersRef = useRef<ToolPointerHandlers>({})
  const { cursor, pointerHandlers, overlay } = usePlanController(canvasRef, activeToolHandlersRef)
  const canvasHandlers = useReportedPointer(pointerHandlers, overlay.viewport)

  // The stage fills the plan pane and is the element the size observer watches. The
  // Canvas sits absolutely at its top-left, so the Canvas size can never hold the stage
  // open, and the overlay (inset: 0) registers over the stage.
  return (
    <div
      ref={stageRef}
      className="plan-stage"
      style={{ minWidth: MIN_PLAN_STAGE_WIDTH, minHeight: MIN_PLAN_STAGE_HEIGHT }}
      onPointerDownCapture={dropMarkedText}
    >
      <canvas
        ref={canvasRef}
        width={stageSize.width}
        height={stageSize.height}
        aria-label="Floor plan"
        className="plan-view"
        style={{ touchAction: 'none', cursor }}
        {...canvasHandlers}
      />
      <PlanOverlay {...overlay} />
      <ActiveToolPointerSlot handlersRef={activeToolHandlersRef} />
    </div>
  )
}
