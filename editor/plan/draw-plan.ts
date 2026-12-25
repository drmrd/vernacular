/* eslint-disable max-lines -- the cohesive plan-drawing seam: one small routine per drawable layer (rooms, walls, openings, dimensions, stairs, underlays, handles). Splitting it would scatter the PlanDrawingContext seam this module defines. */
import {
  DEFAULT_METRIC_PREFERENCES,
  effectiveWallThickness,
  linePath,
  pathEnd,
  pathStart,
  uncoveredPartsOf,
  wallFaceGeometry,
  wallFootprints,
  type OpeningSceneNode,
  type PlacedPlanPrimitive,
  type PlanBounds,
  type PlanLayer,
  type Point,
  type RoomSceneNode,
  type StairSceneNode,
  type UnitPreferences,
  type WallCoverage,
  type WallFaceStretch,
  type WallSceneNode,
} from '../../core'
import { drawDimension, type DrawableDimension } from './draw-dimension'
import { drawFurniture, type DrawableFurniture } from './draw-furniture'
import { drawGhost } from './draw-ghost'
import { drawOpening, type DrawableOpening, type JambThickness } from './draw-opening'
import { drawPlanPrimitiveEmphasis } from './draw-plan-primitive-emphasis'
import { drawPlanPrimitives } from './draw-plan-primitives'
import { drawStair } from './draw-stair'
import { drawSurfacePaint, type SurfacePaintLayer } from './draw-surface-paint'
import { drawUnderlays, drawCalibration, type DrawableUnderlay } from './draw-underlay'
import { LABEL_FONT_SIZE_PX, LABEL_LINE_HEIGHT_PX } from './label-constants'
import { jambThicknessFor } from './opening-jamb-thickness'
import { openingCorners, openingJambs } from './opening-geometry'
import { inSelectedElement, selectedStretchFaces } from './selected-open-stretches'
import { openingSpansAlong, type HostWallRun } from './opening-spans'
import { visibleGridLines } from './grid'
import {
  centerOf,
  layoutDimensionLabels,
  layoutRoomLabels,
  type RoomLabelLayout,
} from './label-layout'
import { roomFillRings, roomHoverRings } from './room-fill-rings'
import { roomLabelContent, type RoomLabelOptions } from './room-label'
import { drawRulers } from './ruler'
import { PLAN_INK_EMPHASIS, PLAN_INK_OVERLAY_WIDTH, PLAN_INK_WIDTH } from './plan-ink'
import { DEFAULT_PLAN_PALETTE, type PlanPalette } from './plan-palette'
import {
  planWallGeometry,
  planWallGraph,
  strippedWallId,
  type PlanWallGraphResolver,
} from './plan-wall-graph'
import type { SnapResult } from './snap'
import { worldToScreen, type Viewport } from './viewport'

export { drawRulers } from './ruler'

export interface PlanDrawingContext {
  lineWidth: number
  lineCap: CanvasLineCap
  strokeStyle: string | CanvasGradient | CanvasPattern
  fillStyle: string | CanvasGradient | CanvasPattern
  font: string
  textAlign: CanvasTextAlign
  textBaseline: CanvasTextBaseline
  globalAlpha: number
  clearRect(x: number, y: number, width: number, height: number): void
  beginPath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise?: boolean,
  ): void
  closePath(): void
  setLineDash(segments: readonly number[]): void
  stroke(): void
  fill(): void
  fillText(text: string, x: number, y: number): void
  fillRect(x: number, y: number, width: number, height: number): void
  drawImage(image: CanvasImageSource, dx: number, dy: number, dWidth: number, dHeight: number): void
  save(): void
  restore(): void
  translate(x: number, y: number): void
  rotate(angle: number): void
}

export interface PreviewSegment {
  fullLengthGuide?: boolean
  start: Point
  end: Point
}

export interface DrawPlanOptions {
  walls: WallSceneNode[]
  viewport: Viewport
  width: number
  height: number
  selectedIds: ReadonlySet<string>
  preview?: PreviewSegment
  rooms?: readonly RoomSceneNode[]
  grid?: boolean
  rulers?: boolean
  snap?: SnapResult
  marquee?: PlanBounds
  endpointHandles?: WallSceneNode
  /** The opening whose two jamb resize handles paint over the wall, or absent for none. */
  openingResizeHandles?: OpeningSceneNode
  /** Where the handles of the selected element paint, in plan millimeters. Default: none. */
  elementHandles?: readonly Point[]
  /** The id of the single entity to highlight as a hover preview, or absent for none. */
  hoveredId?: string
  roomLabels?: RoomLabelOptions
  underlays?: readonly DrawableUnderlay[]
  openings?: readonly DrawableOpening[]
  /** Placed furniture pieces drawn above the walls. */
  furniture?: readonly DrawableFurniture[]
  stairs?: readonly StairSceneNode[]
  /** The primitives of the element kinds on the floor being drawn. Default: none. */
  elementPrimitives?: readonly PlacedPlanPrimitive[]
  /** The ids of the scene nodes whose primitives are outlined again in the selection color. */
  selectedNodeIds?: ReadonlySet<string>
  /** The ids of the scene nodes whose primitives are outlined again in the hover color, unless selected. */
  hoveredNodeIds?: ReadonlySet<string>
  dimensions?: readonly DrawableDimension[]
  calibration?: PreviewSegment
  ghost?: readonly PreviewSegment[]
  surfacePaint?: Pick<
    SurfacePaintLayer,
    'treatmentForFace' | 'activeSurface' | 'highlightedSurface'
  >
  /** The active floor's solid paint color; tints every room fill when set. */
  roomFillColor?: string
  /** The canvas color palette; defaults to the warm light-theme palette when absent. */
  palette?: PlanPalette
  /**
   * Resolves the planar graph of the drawn walls. A memoized resolver can reuse the
   * graph and preview coverage between scene changes.
   */
  wallGraphFor?: PlanWallGraphResolver
}

// Defined relative to the cut weight, not a literal, so a future retune of the
// cut role keeps the selected-room highlight reading heavier than the wall ink.
const SELECTED_ROOM_LINE_WIDTH = PLAN_INK_WIDTH.cut + PLAN_INK_EMPHASIS
// Defined relative to the cut weight, not a literal, so a future retune of the
// cut role keeps the hover highlight reading heavier than the wall ink it marks.
const HOVER_HIGHLIGHT_LINE_WIDTH = PLAN_INK_WIDTH.cut + PLAN_INK_EMPHASIS
// A wall's two faces are the plan's cut plane, so they ink at the cut weight
// whatever thickness the wall itself projects to.
const WALL_FACE_LINE_WIDTH = PLAN_INK_WIDTH.cut
// The wall being drawn is not built yet, so it inks at the overlay weight rather
// than the cut weight it takes once the segment is committed.
const PREVIEW_LINE_WIDTH = PLAN_INK_OVERLAY_WIDTH
const START_MARKER_RADIUS = 4
const FULL_CIRCLE = Math.PI * 2
const LINE_CAP = 'round' as const
// The grid rules behind every other layer, so it takes the lightest ink role.
const GRID_LINE_WIDTH = PLAN_INK_WIDTH.annotation
const SNAP_MARKER_COLOR = '#f08c00'
const SNAP_MARKER_RADIUS_PX = 5
const SNAP_MARKER_LINE_WIDTH = PLAN_INK_OVERLAY_WIDTH
const ENDPOINT_HANDLE_RADIUS_PX = 5
// The marquee is a hairline box around a drag, not ink on the plan: annotation weight.
const MARQUEE_LINE_WIDTH = PLAN_INK_WIDTH.annotation
const LABEL_FONT = `${LABEL_FONT_SIZE_PX}px sans-serif`
const LABEL_TEXT_ALIGN = 'center' as const
const LABEL_TEXT_BASELINE = 'middle' as const

// The canvas palette for this draw, from the options or the warm default.
function paletteOf(options: DrawPlanOptions): PlanPalette {
  return options.palette ?? DEFAULT_PLAN_PALETTE
}

export function drawGrid(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  const size = { width: options.width, height: options.height }
  ctx.strokeStyle = paletteOf(options).grid
  ctx.lineWidth = GRID_LINE_WIDTH
  for (const line of visibleGridLines(options.viewport, size).lines) {
    ctx.beginPath()
    if (line.orientation === 'vertical') {
      ctx.moveTo(line.screen, 0)
      ctx.lineTo(line.screen, size.height)
    } else {
      ctx.moveTo(0, line.screen)
      ctx.lineTo(size.width, line.screen)
    }
    ctx.stroke()
  }
}

/** Paints the rubber-band marquee at its screen position so it tracks pan and zoom. */
export function drawMarquee(
  ctx: PlanDrawingContext,
  rect: PlanBounds,
  options: DrawPlanOptions,
): void {
  const palette = paletteOf(options)
  const min = worldToScreen(rect.min, options.viewport)
  const max = worldToScreen(rect.max, options.viewport)
  const width = max.x - min.x
  const height = max.y - min.y
  ctx.fillStyle = palette.marqueeFill
  ctx.fillRect(min.x, min.y, width, height)
  ctx.strokeStyle = palette.selection
  ctx.lineWidth = MARQUEE_LINE_WIDTH
  ctx.beginPath()
  ctx.moveTo(min.x, min.y)
  ctx.lineTo(max.x, min.y)
  ctx.lineTo(max.x, max.y)
  ctx.lineTo(min.x, max.y)
  ctx.closePath()
  ctx.stroke()
}

export function drawPlan(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  ctx.clearRect(0, 0, options.width, options.height)
  // The wall network is resolved once and shared by the two wall passes below.
  // Both passes read the same mitred, opening-broken geometry, so building the
  // graph twice would cost the same work and risk the passes disagreeing.
  const { wallEdges, jambThickness, coverage } = drawableWallEdges(options)
  // Underlays paint first so they sit beneath the grid and the plan.
  drawUnderlays(ctx, options.underlays, options.viewport)
  if (options.grid) drawGrid(ctx, options)
  drawRooms(ctx, options)
  drawElementLayer(ctx, options, 'belowWalls')
  // Stairs sit on top of the floor fills but below the wall strokes, like a room.
  drawStairs(ctx, options)
  // The wall pass straddles the surface-paint layer: the poche is the solid the
  // paint is applied to, so a band reads as a finish laid over the wall's cut
  // cavity, while the face lines are the cut plane itself and stay on top.
  drawWallPoche(ctx, wallEdges, options)
  drawSurfacePaintLayer(ctx, wallEdges, options)
  drawWallFaces(ctx, wallEdges, options)
  drawSelectedOpenStretches(ctx, options)
  // A chimney stack and its like draw with the walls, before the openings that break them.
  drawElementLayer(ctx, options, 'atWalls')
  // Openings break the wall stroke, so they paint after the walls.
  drawOpenings(ctx, options, jambThickness)
  // Furniture sits above the wall/opening layer but below the interaction overlays.
  drawFurnitureLayer(ctx, options)
  drawElementLayer(ctx, options, 'aboveWalls')
  if (options.endpointHandles) drawEndpointHandles(ctx, options.endpointHandles, options)
  if (options.openingResizeHandles)
    drawOpeningResizeHandles(ctx, options.openingResizeHandles, options.viewport)
  drawElementHandles(ctx, options)
  drawPreview(ctx, options, coverage)
  if (options.snap) drawSnapIndicator(ctx, options.snap, options.viewport)
  if (options.marquee) drawMarquee(ctx, options.marquee, options)
  drawRoomLabels(ctx, options)
  // Dimensions are annotation overlays above the plan but below the ruler chrome.
  drawDimensions(ctx, options)
  drawElementLayer(ctx, options, 'annotation')
  drawSelectedElementPrimitives(ctx, options)
  // Calibration sits above the plan but below the rulers.
  drawCalibration(ctx, options.calibration, options.viewport)
  // The move-drag ghost sits above the plan but below the rulers, like the preview.
  drawGhost(ctx, options.ghost, { viewport: options.viewport, palette: paletteOf(options) })
  // The hover cue paints on top of every entity layer but beneath the ruler chrome.
  drawHoverHighlight(ctx, options)
  drawHoveredElementPrimitives(ctx, options)
  if (options.rulers) drawRulers(ctx, options)
}

/** Outline the hovered entity in the single hover style, resolving the id across openings, walls, dimensions, then rooms. */
function drawHoverHighlight(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  const hoveredId = options.hoveredId
  if (hoveredId === undefined) return
  const opening = options.openings?.find((candidate) => candidate.node.id === hoveredId)
  if (opening !== undefined) {
    strokeHoverRings(ctx, [openingCorners(opening.node)], options)
    return
  }
  const wall = options.walls.find((candidate) => candidate.id === hoveredId)
  if (wall !== undefined) {
    const path = wall.path
    strokeHoverSegment(ctx, { start: pathStart(path), end: pathEnd(path) }, options)
    return
  }
  const dimension = options.dimensions?.find((candidate) => candidate.node.id === hoveredId)
  if (dimension !== undefined) {
    strokeHoverSegment(ctx, dimension.node, options)
    return
  }
  const room = options.rooms?.find((candidate) => candidate.id === hoveredId)
  if (room !== undefined) {
    strokeHoverRings(ctx, roomHoverRings(room), options)
  }
}

/** Stroke a single hover-colored segment between a segment's two world endpoints. */
function strokeHoverSegment(
  ctx: PlanDrawingContext,
  segment: PreviewSegment,
  options: DrawPlanOptions,
): void {
  const from = worldToScreen(segment.start, options.viewport)
  const to = worldToScreen(segment.end, options.viewport)
  ctx.strokeStyle = paletteOf(options).hover
  ctx.lineWidth = HOVER_HIGHLIGHT_LINE_WIDTH
  ctx.lineCap = LINE_CAP
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
}

/** Stroke a single hover-colored outline of closed rings. */
function strokeHoverRings(
  ctx: PlanDrawingContext,
  rings: readonly (readonly Point[])[],
  options: DrawPlanOptions,
): void {
  ctx.strokeStyle = paletteOf(options).hover
  ctx.lineWidth = HOVER_HIGHLIGHT_LINE_WIDTH
  ctx.lineCap = LINE_CAP
  ctx.beginPath()
  for (const ring of rings) traceRingPath(ctx, ring, options.viewport)
  ctx.stroke()
}

/** Paint the element primitives of one layer at its place among the plan passes. */
function drawElementLayer(
  ctx: PlanDrawingContext,
  options: DrawPlanOptions,
  layer: PlanLayer,
): void {
  drawPlanPrimitives(ctx, {
    primitives: options.elementPrimitives ?? [],
    layer,
    viewport: options.viewport,
    palette: paletteOf(options),
  })
}

/** Outline the primitives of the selected nodes again, over every layer drawn so far. */
function drawSelectedElementPrimitives(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  const selectedNodeIds = options.selectedNodeIds
  if (selectedNodeIds === undefined) return
  drawPlanPrimitiveEmphasis(ctx, {
    primitives: (options.elementPrimitives ?? []).filter(({ nodeId }) =>
      selectedNodeIds.has(nodeId),
    ),
    color: paletteOf(options).selection,
    viewport: options.viewport,
  })
}

/** Outline the primitives of the hovered nodes in the hover color, leaving the selected ones to the selection color. */
function drawHoveredElementPrimitives(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  const { hoveredNodeIds, selectedNodeIds } = options
  if (hoveredNodeIds === undefined) return
  drawPlanPrimitiveEmphasis(ctx, {
    primitives: (options.elementPrimitives ?? []).filter(
      ({ nodeId }) => hoveredNodeIds.has(nodeId) && !selectedNodeIds?.has(nodeId),
    ),
    color: paletteOf(options).hover,
    viewport: options.viewport,
  })
}

/** Paint each opening's plan symbol over the wall stroke it breaks. */
function drawOpenings(
  ctx: PlanDrawingContext,
  options: DrawPlanOptions,
  jambThickness: JambThickness,
): void {
  const palette = paletteOf(options)
  for (const opening of options.openings ?? []) {
    const selected = opening.selected || inSelectedElement(opening.node, options.selectedNodeIds)
    drawOpening(
      ctx,
      { ...opening, selected },
      { viewport: options.viewport, palette, jambThickness },
    )
  }
}

/** Paint each placed furniture piece above the wall and opening layer. */
function drawFurnitureLayer(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  const palette = paletteOf(options)
  for (const piece of options.furniture ?? []) {
    drawFurniture(ctx, piece, { viewport: options.viewport, palette })
  }
}

/** Fill each room first so the wall strokes render on top of the floor tint. */
function drawRooms(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  const palette = paletteOf(options)
  for (const room of options.rooms ?? []) {
    drawRoom(ctx, room, {
      viewport: options.viewport,
      selected: options.selectedIds.has(room.id),
      roomFill: palette.roomFill,
      selection: palette.selection,
      selectionFill: palette.selectionFill,
      ...(options.roomFillColor !== undefined && { fillColor: options.roomFillColor }),
    })
  }
}

/** Paint each stair's footprint over the floor fills but beneath the wall strokes. */
function drawStairs(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  const palette = paletteOf(options)
  for (const stair of options.stairs ?? []) {
    drawStair(ctx, stair, {
      viewport: options.viewport,
      palette,
      selected: options.selectedIds.has(stair.id),
    })
  }
}

/** The viewport and poche fill color bundled so `fillPocheRing` stays within the parameter limit. */
interface PochePainter {
  viewport: Viewport
  /** The palette's poche fill color for this draw. */
  poche: string
}

/** Fill the cut cavity of every wall stretch beneath the surface-paint bands. */
function drawWallPoche(
  ctx: PlanDrawingContext,
  edges: readonly DrawableWallEdge[],
  options: DrawPlanOptions,
): void {
  const pochePainter: PochePainter = { viewport: options.viewport, poche: paletteOf(options).poche }
  for (const edge of edges) {
    for (const stretch of edge.stretches) {
      fillPocheRing(ctx, stretch.poche, pochePainter)
    }
  }
}

/** Fill one stretch's cut cavity as its own closed path. */
function fillPocheRing(
  ctx: PlanDrawingContext,
  ring: readonly Point[],
  painter: PochePainter,
): void {
  ctx.fillStyle = painter.poche
  ctx.beginPath()
  traceRingPath(ctx, ring, painter.viewport)
  ctx.fill()
}

/** The viewport and face-line ink color bundled so `strokeFaceLine` stays within the parameter limit. */
interface FacePainter {
  viewport: Viewport
  /** The wall or selection ink to stroke the face line with, resolved per edge. */
  ink: string
}

/** Stroke both face lines of every wall stretch above the surface-paint bands. */
function drawWallFaces(
  ctx: PlanDrawingContext,
  edges: readonly DrawableWallEdge[],
  options: DrawPlanOptions,
): void {
  const palette = paletteOf(options)
  for (const edge of edges) {
    const ink = edge.selected ? palette.selection : palette.wall
    const facePainter: FacePainter = { viewport: options.viewport, ink }
    for (const stretch of edge.stretches) {
      strokeFaceLine(ctx, stretch.plusFace, facePainter)
      strokeFaceLine(ctx, stretch.minusFace, facePainter)
    }
  }
}

/** Stroke the face lines across each open stretch that a selected element leaves in a wall. */
function drawSelectedOpenStretches(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  const facePainter: FacePainter = {
    viewport: options.viewport,
    ink: paletteOf(options).selection,
  }
  for (const face of selectedStretchFaces(options.walls, options.selectedNodeIds)) {
    strokeFaceLine(ctx, face, facePainter)
  }
}

/** Stroke one face line as its own path, so the two faces never join at their ends. */
function strokeFaceLine(
  ctx: PlanDrawingContext,
  face: readonly [Point, Point],
  painter: FacePainter,
): void {
  const from = worldToScreen(face[0], painter.viewport)
  const to = worldToScreen(face[1], painter.viewport)
  ctx.lineCap = LINE_CAP
  ctx.lineWidth = WALL_FACE_LINE_WIDTH
  ctx.strokeStyle = painter.ink
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
}

/**
 * One graph edge of the wall network, ready to draw. The graph edge, not the wall
 * node, is the unit of drawing: a T junction splits an authored wall into several
 * edges, and only the per-edge footprint carries the mitred corners that make the
 * joint tile. The owning wall node is resolved per edge for its selection state.
 */
interface DrawableWallEdge {
  centerline?: PaintCenterline
  /** The standing stretches the edge's openings leave, in order from its start. */
  stretches: WallFaceStretch[]
  /** Whether the wall node this edge came from is selected. */
  selected: boolean
}

interface PaintCenterline extends HostWallRun {
  covers: readonly string[]
}

/** The mitred, opening-broken symbology of every wall edge on the plan. */
function drawableWallEdges(options: DrawPlanOptions) {
  const resolver = options.wallGraphFor ?? planWallGraph
  const geometry = resolver.withCoverage?.(options.walls)
  const graph = geometry?.graph ?? resolver(options.walls)
  const wallByEdgeId = new Map(options.walls.map((wall) => [strippedWallId(wall), wall]))
  const thicknessByEdge = graph.edges.map((edge) => {
    const wall = wallByEdgeId.get(edge.wallId)
    return wall === undefined ? 0 : effectiveWallThickness(wall)
  })
  const footprints = wallFootprints(graph, thicknessByEdge)
  const openings = openingNodesOf(options)
  const wallEdges: DrawableWallEdge[] = graph.edges.map((edge, index) => {
    const wall = wallByEdgeId.get(edge.wallId)
    const selected =
      wall !== undefined &&
      (options.selectedIds.has(wall.id) || inSelectedElement(wall, options.selectedNodeIds))
    const corners = footprints[index]
    const start = graph.vertices[edge.a]
    const end = graph.vertices[edge.b]
    // `wallFootprints` returns one footprint per graph edge and every edge references
    // vertices that exist in `graph.vertices`, so this branch is unreachable; it exists
    // only to satisfy noUncheckedIndexedAccess.
    if (corners === undefined || start === undefined || end === undefined) {
      return { stretches: [], selected }
    }
    const centerline: PaintCenterline = {
      start,
      end,
      wallId: edge.wallId,
      covers: edge.covers ?? [],
    }
    const gaps = openingSpansAlong(centerline, openings)
    return { centerline, stretches: wallFaceGeometry({ ...centerline, corners, gaps }), selected }
  })
  const jambThickness = jambThicknessFor(graph, thicknessByEdge)
  return { wallEdges, jambThickness, coverage: geometry?.coverage }
}

/** The scene nodes behind the plan's drawable openings, the form both wall layers project onto their walls. */
function openingNodesOf(options: DrawPlanOptions): OpeningSceneNode[] {
  return (options.openings ?? []).map((opening) => opening.node)
}

/**
 * Use the graph runs for overlapping walls. Other bands keep their authored endpoints at junctions.
 * The runs stop at an open stretch, so they carry none.
 */
function paintWallRuns(walls: readonly WallSceneNode[], edges: readonly DrawableWallEdge[]) {
  const overlappingIds = new Set<string>()
  for (const { centerline } of edges) {
    if (centerline?.covers.length) {
      overlappingIds.add(centerline.wallId)
      for (const coveredId of centerline.covers) overlappingIds.add(coveredId)
    }
  }
  if (overlappingIds.size === 0) return walls
  const runsByWallId = new Map<string, PaintCenterline[]>()
  for (const { centerline } of edges) {
    if (centerline === undefined || !overlappingIds.has(centerline.wallId)) continue
    const runs = runsByWallId.get(centerline.wallId) ?? []
    runs.push(centerline)
    runsByWallId.set(centerline.wallId, runs)
  }
  return walls.flatMap((wall) => {
    const wallId = strippedWallId(wall)
    if (!overlappingIds.has(wallId)) return [wall]
    return (runsByWallId.get(wallId) ?? []).map(({ start, end, covers }) => ({
      ...wall,
      path: linePath(start, end),
      openStretches: [],
      covers,
    }))
  })
}

/** Paint the surface-paint face bands and the active-surface highlight beneath the wall strokes. */
function drawSurfacePaintLayer(
  ctx: PlanDrawingContext,
  edges: readonly DrawableWallEdge[],
  options: DrawPlanOptions,
): void {
  if (options.surfacePaint === undefined) return
  const { walls, viewport } = options
  // The bands break at the same jambs the poche and face lines do, so the layer
  // needs the openings as well as the walls.
  const openings = openingNodesOf(options)
  drawSurfacePaint(ctx, {
    walls: paintWallRuns(walls, edges),
    viewport,
    openings,
    ...options.surfacePaint,
  })
}

/** Paint each dimension as an annotation overlay above the plan. */
function drawDimensions(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  const preferences = options.roomLabels?.preferences ?? DEFAULT_METRIC_PREFERENCES
  const palette = paletteOf(options)
  const dimensions = options.dimensions ?? []
  const layouts = layoutDimensionLabels(
    dimensions.map((dimension) => dimension.node),
    options.viewport,
    { preferences },
  )
  const labelById = new Map(layouts.map((layout) => [layout.dimensionId, centerOf(layout.box)]))
  for (const dimension of dimensions) {
    const labelAnchor = labelById.get(dimension.node.id)
    const anchorOption = labelAnchor !== undefined ? { labelAnchor } : {}
    drawDimension(ctx, dimension, {
      viewport: options.viewport,
      palette,
      preferences,
      ...anchorOption,
    })
  }
}

/** Paint every room's label as an overlay above the fills and wall strokes so the text reads on top. */
function drawRoomLabels(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  const roomLabels = options.roomLabels
  if (roomLabels === undefined) return
  const palette = paletteOf(options)
  const rooms = options.rooms ?? []
  // layoutRoomLabels returns one layout per room in input order, so each room is
  // drawn with the layout at the same index. The hidden ones paint nothing.
  const layouts = layoutRoomLabels(rooms, options.viewport, {
    preferences: roomLabels.preferences,
  })
  rooms.forEach((room, index) => {
    const layout = layouts[index]
    if (layout === undefined) return
    drawRoomLabel(ctx, room, {
      viewport: options.viewport,
      preferences: roomLabels.preferences,
      label: palette.label,
      anchor: centerOf(layout.box),
      kind: layout.kind,
    })
  })
}

interface RoomDrawing {
  viewport: Viewport
  selected: boolean
  /** The default unselected room fill, from the palette. */
  roomFill: string
  /** The selection color for the selected-room outline. */
  selection: string
  /** The fill wash for a selected room, from the palette. */
  selectionFill: string
  /** The floor paint tint for an unselected room, or undefined for the default fill. */
  fillColor?: string
}

function drawRoom(ctx: PlanDrawingContext, room: RoomSceneNode, drawing: RoomDrawing): void {
  const [firstPoint, ...remainingPoints] = room.polygon
  if (firstPoint === undefined || remainingPoints.length < 2) return
  ctx.fillStyle = drawing.fillColor ?? (drawing.selected ? drawing.selectionFill : drawing.roomFill)
  ctx.beginPath()
  for (const ring of roomFillRings(room)) traceRingPath(ctx, ring, drawing.viewport)
  ctx.fill()
  if (drawing.selected) {
    ctx.strokeStyle = drawing.selection
    ctx.lineWidth = SELECTED_ROOM_LINE_WIDTH
    ctx.stroke()
  }
}

/** Trace one closed ring as a sub-path within the current path. */
function traceRingPath(ctx: PlanDrawingContext, ring: readonly Point[], viewport: Viewport): void {
  ring.forEach((point, index) => {
    const screen = worldToScreen(point, viewport)
    if (index === 0) ctx.moveTo(screen.x, screen.y)
    else ctx.lineTo(screen.x, screen.y)
  })
  ctx.closePath()
}

function drawPreview(
  ctx: PlanDrawingContext,
  options: DrawPlanOptions,
  coverage: WallCoverage | undefined,
): void {
  const { preview, walls } = options
  if (preview === undefined) return
  const color = paletteOf(options).preview
  ctx.lineCap = LINE_CAP
  ctx.lineWidth = PREVIEW_LINE_WIDTH
  ctx.strokeStyle = color
  const uncovered = () => uncoveredPartsOf(coverage ?? planWallGeometry(walls).coverage, preview)
  const parts = preview.fullLengthGuide ? [preview] : uncovered()
  for (const part of parts) {
    const start = worldToScreen(part.start, options.viewport)
    const end = worldToScreen(part.end, options.viewport)
    ctx.beginPath()
    ctx.moveTo(start.x, start.y)
    ctx.lineTo(end.x, end.y)
    ctx.stroke()
  }
  drawStartMarker(ctx, worldToScreen(preview.start, options.viewport), color)
}

function drawStartMarker(ctx: PlanDrawingContext, center: Point, color: string): void {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(center.x, center.y, START_MARKER_RADIUS, 0, FULL_CIRCLE)
  ctx.fill()
}

/** Paint a handle marker at the wall's start and end screen positions so they track pan and zoom. */
export function drawEndpointHandles(
  ctx: PlanDrawingContext,
  wall: WallSceneNode,
  options: DrawPlanOptions,
): void {
  const color = paletteOf(options).selection
  const path = wall.path
  drawEndpointHandle(ctx, worldToScreen(pathStart(path), options.viewport), color)
  drawEndpointHandle(ctx, worldToScreen(pathEnd(path), options.viewport), color)
}

/** Paint a handle marker at the opening's two jamb screen positions so they track pan and zoom. */
export function drawOpeningResizeHandles(
  ctx: PlanDrawingContext,
  opening: OpeningSceneNode,
  viewport: Viewport,
): void {
  const { start, end } = openingJambs(opening)
  drawEndpointHandle(ctx, worldToScreen(start, viewport))
  drawEndpointHandle(ctx, worldToScreen(end, viewport))
}

/** Paint a handle marker at each handle of the selected element. */
function drawElementHandles(ctx: PlanDrawingContext, options: DrawPlanOptions): void {
  const color = paletteOf(options).selection
  for (const point of options.elementHandles ?? []) {
    drawEndpointHandle(ctx, worldToScreen(point, options.viewport), color)
  }
}

function drawEndpointHandle(
  ctx: PlanDrawingContext,
  center: Point,
  color: string = DEFAULT_PLAN_PALETTE.selection,
): void {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(center.x, center.y, ENDPOINT_HANDLE_RADIUS_PX, 0, FULL_CIRCLE)
  ctx.fill()
}

/** Paint the label lines that `kind` allows, centered as a block on the label anchor or on a resolved screen anchor. */
export function drawRoomLabel(
  ctx: PlanDrawingContext,
  room: RoomSceneNode,
  options: {
    viewport: Viewport
    preferences: UnitPreferences
    label: string
    /** The de-conflicted screen center of the label; defaults to the projected label anchor. */
    anchor?: Point
    /** Which lines the layout chose; absent paints all of them. */
    kind?: RoomLabelLayout['kind']
  },
): void {
  if (options.kind === 'hidden') return
  const content = roomLabelContent(room, { preferences: options.preferences })
  const anchor = options.anchor ?? worldToScreen(content.anchor, options.viewport)
  ctx.font = LABEL_FONT
  ctx.fillStyle = options.label
  ctx.textAlign = LABEL_TEXT_ALIGN
  ctx.textBaseline = LABEL_TEXT_BASELINE
  if (content.name === undefined) {
    ctx.fillText(content.area, anchor.x, anchor.y)
    return
  }
  if (options.kind === 'name-only') {
    ctx.fillText(content.name, anchor.x, anchor.y)
    return
  }
  ctx.fillText(content.name, anchor.x, anchor.y - LABEL_LINE_HEIGHT_PX / 2)
  ctx.fillText(content.area, anchor.x, anchor.y + LABEL_LINE_HEIGHT_PX / 2)
}

/** Paint a ring marker at the snapped point so the user sees where the next click lands. */
export function drawSnapIndicator(
  ctx: PlanDrawingContext,
  snap: SnapResult,
  viewport: Viewport,
): void {
  const center = worldToScreen(snap.point, viewport)
  ctx.strokeStyle = SNAP_MARKER_COLOR
  ctx.lineWidth = SNAP_MARKER_LINE_WIDTH
  ctx.beginPath()
  ctx.arc(center.x, center.y, SNAP_MARKER_RADIUS_PX, 0, FULL_CIRCLE)
  ctx.stroke()
}
