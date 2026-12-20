import { useLayoutEffect, useState, type RefObject } from 'react'
import {
  sceneGraphOf,
  type OpeningSceneNode,
  type PlacedPlanPrimitive,
  type Point,
  type SceneGraph,
  type UnitPreferences,
  type WallSceneNode,
} from '../../core'
import { useViewOverlay } from '../viewport/view-overlay-context'
import { shownElementPrimitives, type OverlayVisibility } from './hidden-plan-nodes'
import type { DrawableDimension } from './draw-dimension'
import { drawPlan, type DrawPlanOptions, type PreviewSegment } from './draw-plan'
import type { DrawableFurniture } from './draw-furniture'
import type { DrawableOpening } from './draw-opening'
import type { PlanPalette } from './plan-palette'
import { createPlanWallGraphMemo } from './plan-wall-graph'
import type { DrawableUnderlay } from './draw-underlay'
import type { SnapResult } from './snap'
import type { Viewport, ViewportSize } from './viewport'

export type { OverlayVisibility }

export const PLAN_WIDTH = 800
export const PLAN_HEIGHT = 600

export type CanvasRef = RefObject<HTMLCanvasElement | null>

export interface PlanScene {
  walls: DrawPlanOptions['walls']
  // The scene graph always supplies rooms, so this is non-optional here even
  // though drawPlan accepts rooms as an optional overlay.
  rooms: NonNullable<DrawPlanOptions['rooms']>
  selectedIds: ReadonlySet<string>
  // The ids of the scene nodes of the selected elements, whose primitives show the selection color.
  readonly selectedNodeIds: ReadonlySet<string>
  // The ids of the scene nodes of the hovered element, whose primitives show the hover color.
  readonly hoveredNodeIds: ReadonlySet<string>
  // The entity highlighted under the resting pointer in Select mode, or undefined
  // when nothing is hovered.
  hoveredId: string | undefined
  preview: PreviewSegment | undefined
  snap: SnapResult | null
  marquee: DrawPlanOptions['marquee']
  // The single selected wall under the select tool whose endpoint handles paint,
  // or null when no wall is editable.
  endpointHandles: WallSceneNode | null
  // The single selected opening whose jamb resize handles paint, or null when none is.
  openingResizeHandles: OpeningSceneNode | null
  viewport: Viewport
  // The measured stage size the canvas draws at.
  size: ViewportSize
  // The active unit preferences that format the room-label area text.
  preferences: UnitPreferences
  underlays: readonly DrawableUnderlay[]
  openings: readonly DrawableOpening[]
  // Placed furniture pieces plus the live placement ghost, drawn above the walls.
  furniture: readonly DrawableFurniture[]
  dimensions: readonly DrawableDimension[]
  // Stairs drawn over the room fills and beneath the wall strokes.
  stairs: NonNullable<DrawPlanOptions['stairs']>
  // The live calibration measurement segment, or undefined when not measuring.
  calibration: PreviewSegment | undefined
  // The translated ghost of the selection during a move-drag, empty otherwise.
  ghost: readonly PreviewSegment[]
  // The per-face treatment lookup and active surface the plan renders as paint
  // bands and a highlight beneath the wall strokes.
  surfacePaint: NonNullable<DrawPlanOptions['surfacePaint']>
  // The active floor's solid paint color, which tints the room fills, or undefined
  // when the floor is unpainted.
  roomFillColor: string | undefined
  // What the element kinds draw on the active floor.
  elementPrimitives: readonly PlacedPlanPrimitive[]
}

/** The scene of the plan being edited, which can have handles to paint. */
export interface EditedPlanScene extends PlanScene {
  // Where the handles of the selected element paint, in plan millimeters, or absent for none.
  elementHandles?: readonly Point[]
}

/**
 * The scene graph as the plan's DOM overlay should read it. The overlay lays out a
 * measurement chip and a focusable proxy per dimension from the graph, not from the
 * draw options, so a Dimensions toggle that reached only the canvas would leave the
 * numbers on screen over nothing and keep them in the tab order.
 */
export function scopeSceneToShownAnnotations(
  graph: SceneGraph,
  overlay: OverlayVisibility,
): SceneGraph {
  return overlay.showDimensions ? graph : sceneGraphOf({ ...graph, dimensions: [] })
}

/**
 * The draw options the plan carries only when the scene has them set: the active
 * floor's paint color, the pointer's hover, the in-progress preview, the snap
 * indicator, the marquee, the two handle sets, the calibration measurement, and the
 * move-drag ghost. Each is spread in only when present, so an unset one stays absent
 * rather than explicitly undefined, which exactOptionalPropertyTypes refuses.
 */
function optionalDrawOptions(scene: PlanScene): Partial<DrawPlanOptions> {
  return {
    ...(scene.roomFillColor !== undefined ? { roomFillColor: scene.roomFillColor } : {}),
    ...(scene.hoveredId !== undefined ? { hoveredId: scene.hoveredId } : {}),
    ...(scene.preview ? { preview: scene.preview } : {}),
    ...(scene.snap ? { snap: scene.snap } : {}),
    ...(scene.marquee ? { marquee: scene.marquee } : {}),
    ...(scene.endpointHandles ? { endpointHandles: scene.endpointHandles } : {}),
    ...(scene.openingResizeHandles ? { openingResizeHandles: scene.openingResizeHandles } : {}),
    ...(scene.calibration ? { calibration: scene.calibration } : {}),
    ...(scene.ghost.length > 0 ? { ghost: scene.ghost } : {}),
  }
}

/**
 * Assembles the drawPlan options from the flattened scene leaves, the resolved
 * canvas palette, and what the header's view toggles show.
 */
export function buildDrawOptions(
  scene: EditedPlanScene,
  palette: PlanPalette,
  overlay: OverlayVisibility,
): DrawPlanOptions {
  return {
    walls: scene.walls,
    rooms: scene.rooms,
    viewport: scene.viewport,
    width: scene.size.width,
    height: scene.size.height,
    selectedIds: scene.selectedIds,
    grid: overlay.showGrid,
    // The rulers are their own canvas-chrome layer in the design language, and the
    // header toggle is labeled Grid alone, so hiding the grid leaves them standing.
    rulers: true,
    palette,
    roomLabels: { preferences: scene.preferences },
    underlays: scene.underlays,
    openings: scene.openings,
    furniture: scene.furniture,
    elementHandles: scene.elementHandles ?? [],
    // A hidden dimension is not drawn and not hover-highlighted either, both of
    // which the draw reads off this one list.
    dimensions: overlay.showDimensions ? scene.dimensions : [],
    stairs: scene.stairs,
    surfacePaint: scene.surfacePaint,
    elementPrimitives: shownElementPrimitives(scene.elementPrimitives, overlay),
    selectedNodeIds: scene.selectedNodeIds,
    hoveredNodeIds: scene.hoveredNodeIds,
    ...optionalDrawOptions(scene),
  }
}

/**
 * Redraws the canvas whenever any draw-meaningful scene leaf changes. The effect
 * depends on each leaf member individually rather than on the per-render scene
 * object, which would rasterize on every render; the scene members are listed
 * explicitly because exhaustive-deps cannot infer them through buildDrawOptions. It runs
 * in the layout phase because a canvas clears when its width is set, so a later redraw
 * after a resize would paint one blank frame.
 */
// eslint-disable-next-line max-lines-per-function -- one draw-meaningful scene leaf per line reads clearer than merging unrelated dependencies.
export function usePlanRedraw(
  canvasRef: CanvasRef,
  scene: EditedPlanScene,
  palette: PlanPalette,
): void {
  const overlay = useViewOverlay()
  const [wallGraphFor] = useState(createPlanWallGraphMemo)
  const options = { ...buildDrawOptions(scene, palette, overlay), wallGraphFor }
  useLayoutEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (ctx) drawPlan(ctx, options)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- leaf deps, not `options`/`scene`
  }, [
    canvasRef,
    scene.walls,
    scene.rooms,
    scene.selectedIds,
    scene.selectedNodeIds,
    scene.hoveredNodeIds,
    scene.hoveredId,
    scene.preview,
    scene.snap,
    scene.marquee,
    scene.endpointHandles,
    scene.openingResizeHandles,
    scene.elementHandles,
    scene.viewport,
    scene.size,
    scene.preferences,
    scene.underlays,
    scene.openings,
    scene.furniture,
    scene.dimensions,
    scene.stairs,
    scene.calibration,
    scene.ghost,
    scene.surfacePaint,
    scene.roomFillColor,
    scene.elementPrimitives,
    overlay.showGrid,
    overlay.showDimensions,
    overlay.showRoofLines,
    palette,
    wallGraphFor,
  ])
}
