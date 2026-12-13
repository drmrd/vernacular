import { BUILTIN_ELEMENT_KINDS } from '../../elements/builtin-kinds'
import type { ElementKindRegistry } from '../../elements/element-kind'
import type { PlacedPlanPrimitive, PlanLayer } from '../../elements/plan-primitive'
import { dimensionGeometry } from '../../geometry/dimension'
import type { DimensionGeometry } from '../../geometry/dimension'
import { polygonCentroid } from '../../geometry/polygon'
import { dot, subtract } from '../../geometry/vector'
import { wallFaceGeometry } from '../../geometry/wall-face'
import type { WallFaceGap, WallFaceRun, WallFaceStretch } from '../../geometry/wall-face'
import { pathEnd, pathStart, tangentAlong } from '../../geometry/wall-path'
import type { WallPath } from '../../geometry/wall-path'
import type { Point, Project } from '../../model/types'
import type { UnitPreferences } from '../../units'
import { formatArea, formatLength, lengthFormatOptions, preferencesForUnits } from '../../units'
import { effectiveWallThickness } from '../../scene/construction-profile'
import { deriveSceneGraph } from '../../scene/scene-graph'
import { sceneGraphOf } from '../../scene/scene-graph-of'
import { scopeSceneGraph } from '../../scene/scene-scope'
import type {
  DimensionSceneNode,
  OpeningSceneNode,
  RoomSceneNode,
  SceneGraph,
  WallSceneNode,
} from '../../scene/scene-graph'
import { planPrimitivesWithoutLayer } from '../../elements/plan-primitive'
import { rawWallId } from '../../scene/wall-id'
import type { Exporter, ExportResult } from '../exporter'
import { DIMENSION_INK, dimensionArrowheads } from './svg-arrowheads'
import { svgDocument, svgGroup, svgLine, svgPolygon, svgText } from './svg-document'
import { SVG_PLAN_PALETTE } from './svg-plan-palette'
import { collectDrawnPrimitives, renderPlanPrimitiveLayer } from './svg-plan-primitives'
import { createSvgView, planContentBounds } from './svg-view'
import type { SvgView } from './svg-view'

/** Room label ink, mirroring the on-screen label color (redeclared in core). */
const LABEL_INK = '#37414d'
/** Room label font size in world millimeters. */
const LABEL_FONT_SIZE = 280
/** Vertical advance between the name and area label lines, in world millimeters. */
const LABEL_LINE_HEIGHT = 320

export interface SvgPlanExportOptions {
  /** Margin around the content in world millimeters. Default 100. */
  marginMm?: number
  /** Unit preferences for area and length text. Defaults to the project's units. */
  preferences?: UnitPreferences
  /** The ids of the floors to draw. Default: every floor. */
  floorIds?: readonly string[] | undefined
  /** False leaves out the room labels and the dimensions. Default true. */
  annotations?: boolean
  /** False leaves out the layer above the walls. Default true. */
  roofLines?: boolean
}

/** Collaborators every render function needs, bundled to keep parameter lists small. */
interface SvgPlanContext {
  view: SvgView
  preferences: UnitPreferences
}

/** The pure SVG exporter for the two-dimensional plan. */
export class SvgPlanExporter implements Exporter<SvgPlanExportOptions> {
  readonly media = 'image/svg+xml'

  constructor(private readonly kinds: ElementKindRegistry = BUILTIN_ELEMENT_KINDS) {}

  export(project: Project, options?: SvgPlanExportOptions): ExportResult {
    const wholeGraph = deriveSceneGraph(project, this.kinds)
    const drawn = withoutSwitchedOffLayers(
      collectDrawnPrimitives(wholeGraph, this.kinds, drawnFloorIds(project, options)),
      options,
    )
    const graph = narrowGraph(wholeGraph, options)
    const bounds = planContentBounds(graph, drawn)
    const view = createSvgView(bounds, options)
    const preferences = options?.preferences ?? preferencesForUnits(project.meta.units)
    const context: SvgPlanContext = { view, preferences }
    const primitiveLayer = (layer: PlanLayer): string[] =>
      renderPlanPrimitiveLayer(drawn, layer, view)
    const annotationLayers =
      options?.annotations === false
        ? []
        : [
            renderRoomLabels(graph, context),
            // Dimensions are annotation overlays painted above the plan.
            renderDimensions(graph, context),
            ...primitiveLayer('annotation'),
          ]
    const body = svgGroup(
      [
        renderRooms(graph, context),
        ...primitiveLayer('belowWalls'),
        renderWalls(graph, context),
        ...primitiveLayer('atWalls'),
        // Openings paint no fill of their own; see `renderOpening`.
        renderOpenings(graph, context),
        ...primitiveLayer('aboveWalls'),
        ...annotationLayers,
      ],
      {},
    )
    return { media: 'image/svg+xml', extension: 'svg', content: svgDocument(view, body) }
  }
}

/** The primitives left once each layer that `options` switches off is dropped whole. */
function withoutSwitchedOffLayers(
  placed: readonly PlacedPlanPrimitive[],
  options: SvgPlanExportOptions | undefined,
): readonly PlacedPlanPrimitive[] {
  const withRoofLines =
    options?.roofLines === false ? planPrimitivesWithoutLayer(placed, 'aboveWalls') : placed
  return options?.annotations === false
    ? planPrimitivesWithoutLayer(withRoofLines, 'annotation')
    : withRoofLines
}

/** The ids of the floors the plan draws, in project order. */
function drawnFloorIds(project: Project, options: SvgPlanExportOptions | undefined): string[] {
  return project.floors.map((floor) => floor.id).filter((floorId) => isDrawnFloor(floorId, options))
}

/** Whether the plan draws the floor: every floor when no floor ids are listed. */
function isDrawnFloor(floorId: string, options: SvgPlanExportOptions | undefined): boolean {
  const floorIds = options?.floorIds
  return floorIds === undefined || floorIds.includes(floorId)
}

/**
 * The graph the plan draws: only the nodes of the listed floors, and no dimensions
 * when annotations are off, so neither widens the view.
 */
function narrowGraph(graph: SceneGraph, options: SvgPlanExportOptions | undefined): SceneGraph {
  const scoped = scopeSceneGraph(graph, (floorId) => isDrawnFloor(floorId, options))
  return sceneGraphOf({
    ...scoped,
    dimensions: options?.annotations === false ? [] : scoped.dimensions,
  })
}

/** A wall node together with the centerline path built from it. */
interface PathedWall {
  node: WallSceneNode
  path: WallPath
}

/** Render every wall as one `<line>` per standing stretch, wrapped in a walls layer group. */
function renderWalls(graph: SceneGraph, { view }: SvgPlanContext): string {
  const lines = graph.walls.flatMap((wall) => wallStrokeLines(wall, graph.openings, view))
  /* eslint-disable-next-line @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(lines, { 'data-layer': 'walls' })
}

/**
 * One `<line>` per stretch of `wall`'s centerline left standing by its openings,
 * in order from the wall's start.
 */
function wallStrokeLines(
  wall: WallSceneNode,
  openings: readonly OpeningSceneNode[],
  view: SvgView,
): string[] {
  const pathed: PathedWall = { node: wall, path: wall.path }
  const stretches = wallFaceGeometry(wallCenterlineRun(pathed, openings))
  return stretches.map((stretch) => wallStrokeLine(pathed, stretch, view))
}

/**
 * `wall` as a `wallFaceGeometry` run whose two faces are the centerline itself.
 * The exported wall symbol is a stroked centerline rather than a poche between two
 * drawn faces, so every corner collapses to the wall's own start or end; each
 * returned stretch then carries the centerline sub-segment the `<line>` needs as
 * `plusFace`.
 */
function wallCenterlineRun(wall: PathedWall, openings: readonly OpeningSceneNode[]): WallFaceRun {
  const { path } = wall
  const start = pathStart(path)
  const end = pathEnd(path)
  return {
    start,
    end,
    corners: {
      aPlus: start,
      aMinus: start,
      bPlus: end,
      bMinus: end,
    },
    gaps: wallOpeningGaps(wall, openings),
  }
}

/** The clear spans `wall`'s own openings cut out of it, as distances from its start. */
function wallOpeningGaps(
  { node, path }: PathedWall,
  openings: readonly OpeningSceneNode[],
): WallFaceGap[] {
  const hostId = rawWallId(node)
  const start = pathStart(path)
  const axis = tangentAlong(path, 0)
  return openings
    .filter((opening) => opening.hostWallId === hostId)
    .map((opening) => wallOpeningGap(start, axis, opening))
}

/** One opening's clear span on `wall`'s axis, from its near jamb to its far jamb. */
function wallOpeningGap(start: Point, axis: Point, opening: OpeningSceneNode): WallFaceGap {
  const [nearJamb, farJamb] = openingJambPoints(opening)
  return {
    from: dot(subtract(nearJamb, start), axis),
    to: dot(subtract(farJamb, start), axis),
  }
}

/** One projected `<line>` for a wall stretch, capped square where a cut bounds it. */
function wallStrokeLine(
  { node, path }: PathedWall,
  stretch: WallFaceStretch,
  view: SvgView,
): string {
  const [from, to] = stretch.plusFace
  const start = view.project(from)
  const end = view.project(to)
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgLine({
    x1: start.x,
    y1: start.y,
    x2: end.x,
    y2: end.y,
    attributes: {
      stroke: SVG_PLAN_PALETTE.wall,
      'stroke-width': effectiveWallThickness(node),
      'stroke-linecap': isUncutStretch(path, from, to) ? 'round' : 'butt',
      // node.id already carries the `wall:` scene-node prefix (see scene-graph).
      'data-node-id': node.id,
    },
  })
  /* eslint-enable @typescript-eslint/naming-convention */
}

/**
 * True when a stretch still reaches both of the wall's own endpoints, rather than
 * being bounded by a cut. A round cap belongs only here: `wallFaceGeometry` passes
 * the run's own corners through untouched at its ends, so exact coordinate equality
 * is the right test and no epsilon is needed.
 */
function isUncutStretch(path: WallPath, from: Point, to: Point): boolean {
  return pointsEqual(from, pathStart(path)) && pointsEqual(to, pathEnd(path))
}

/** Exact coordinate equality. */
function pointsEqual(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y
}

/** Render every opening as its jamb caps, wrapped in an openings layer group. */
function renderOpenings(graph: SceneGraph, context: SvgPlanContext): string {
  const groups = graph.openings.map((opening) => renderOpening(opening, context))
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(groups, { 'data-layer': 'openings' })
  /* eslint-enable @typescript-eslint/naming-convention */
}

/**
 * Render one opening as its two jamb caps.
 *
 * The wall stroke already breaks at the opening's jambs (see `wallOpeningGaps`),
 * so the opening itself paints nothing over the plan beneath it; it only caps the
 * break. The coarse per-family glyph (swing leaf, window frame lines) is deferred
 * per Decision 4: registry-driven symbol classification is an editor/bridge
 * concern, and no committed test drives a glyph this slice.
 */
function renderOpening(opening: OpeningSceneNode, context: SvgPlanContext): string {
  // opening.id already carries the `opening:` scene-node prefix (see scene-graph).
  /* eslint-disable-next-line @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(openingJambs(opening, context), { 'data-node-id': opening.id })
}

/** The opening's two jamb points on the host wall centerline, near jamb first. */
function openingJambPoints(opening: OpeningSceneNode): [Point, Point] {
  const halfWidth = opening.width / 2
  return [
    translate(opening.center, opening.along, -halfWidth),
    translate(opening.center, opening.along, halfWidth),
  ]
}

/** Emit an across-wall `<line>` jamb cap at each of the opening's two jambs. */
function openingJambs(opening: OpeningSceneNode, context: SvgPlanContext): string[] {
  const [jambStart, jambEnd] = openingJambPoints(opening)
  return [jambCap(jambStart, opening, context), jambCap(jambEnd, opening, context)]
}

/** Emit one across-wall jamb cap centered on `jamb`, spanning the host thickness. */
function jambCap(jamb: Point, opening: OpeningSceneNode, { view }: SvgPlanContext): string {
  const halfThickness = opening.hostThickness / 2
  const near = view.project(translate(jamb, opening.normal, -halfThickness))
  const far = view.project(translate(jamb, opening.normal, halfThickness))
  return svgLine({
    x1: near.x,
    y1: near.y,
    x2: far.x,
    y2: far.y,
    attributes: { stroke: SVG_PLAN_PALETTE.wall },
  })
}

/** Translate `origin` along unit `direction` by `distance` (world millimeters). */
function translate(origin: Point, direction: Point, distance: number): Point {
  return { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance }
}

/** Render every room as a projected fill `<polygon>`, wrapped in a rooms layer group. */
function renderRooms(graph: SceneGraph, context: SvgPlanContext): string {
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  const polygons = graph.rooms.map((room) => {
    const projected = room.polygon.map((point) => context.view.project(point))
    // room.id already carries the `room:` scene-node prefix (see scene-graph).
    return svgPolygon(projected, { fill: SVG_PLAN_PALETTE.roomFill, 'data-node-id': room.id })
  })
  return svgGroup(polygons, { 'data-layer': 'rooms' })
  /* eslint-enable @typescript-eslint/naming-convention */
}

/** Render every room's name and area labels, wrapped in a labels layer group painted last. */
function renderRoomLabels(graph: SceneGraph, context: SvgPlanContext): string {
  const labels = graph.rooms.flatMap((room) => renderRoomLabel(room, context))
  /* eslint-disable-next-line @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(labels, { 'data-layer': 'room-labels' })
}

/** Render one room's label: its name above its area, or just the area when unnamed. */
function renderRoomLabel(room: RoomSceneNode, context: SvgPlanContext): string[] {
  const anchor = context.view.project(polygonCentroid(room.polygon))
  const areaText = formatArea(room.area, context.preferences)
  if (room.name === undefined) {
    return [labelText(areaText, anchor)]
  }
  const areaAnchor = { x: anchor.x, y: anchor.y + LABEL_LINE_HEIGHT }
  return [labelText(room.name, anchor), labelText(areaText, areaAnchor)]
}

/** Emit a centered `<text>` line styled like the on-screen room label. */
function labelText(text: string, position: { x: number; y: number }): string {
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgText(text, position, {
    fill: LABEL_INK,
    'font-size': LABEL_FONT_SIZE,
    'text-anchor': 'middle',
  })
  /* eslint-enable @typescript-eslint/naming-convention */
}

/** A world-space line segment with the SVG stroke attributes to render it. */
interface WorldSegment {
  from: Point
  to: Point
  attributes: Record<string, string | number | undefined>
}

/** Project a world segment's endpoints and emit the `<line>` between them in SVG space. */
function svgLineWorld({ view }: SvgPlanContext, segment: WorldSegment): string {
  const start = view.project(segment.from)
  const end = view.project(segment.to)
  return svgLine({
    x1: start.x,
    y1: start.y,
    x2: end.x,
    y2: end.y,
    attributes: segment.attributes,
  })
}

/** Render every dimension as its line, extensions, arrowheads, and length text. */
function renderDimensions(graph: SceneGraph, context: SvgPlanContext): string {
  const groups = graph.dimensions.map((dimension) => renderDimension(dimension, context))
  /* eslint-disable-next-line @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(groups, { 'data-layer': 'dimensions' })
}

/** Render one dimension: offset line, two extension lines, arrowheads, and length text. */
function renderDimension(dimension: DimensionSceneNode, context: SvgPlanContext): string {
  const geom = dimensionGeometry(dimension.start, dimension.end, dimension.offset)
  const ink = { stroke: DIMENSION_INK }
  const fragments = [
    svgLineWorld(context, { from: geom.lineStart, to: geom.lineEnd, attributes: ink }),
    svgLineWorld(context, {
      from: geom.extensionStart[0],
      to: geom.extensionStart[1],
      attributes: ink,
    }),
    svgLineWorld(context, {
      from: geom.extensionEnd[0],
      to: geom.extensionEnd[1],
      attributes: ink,
    }),
    ...dimensionArrowheads(geom, context.view),
    dimensionLabel(dimension, geom, context),
  ]
  // dimension.id already carries the `dimension:` scene-node prefix (see scene-graph).
  /* eslint-disable-next-line @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(fragments, { 'data-node-id': dimension.id })
}

/** Emit the formatted length `<text>` centered at the projected dimension-line midpoint. */
function dimensionLabel(
  dimension: DimensionSceneNode,
  geom: DimensionGeometry,
  context: SvgPlanContext,
): string {
  const start = context.view.project(geom.lineStart)
  const end = context.view.project(geom.lineEnd)
  const midpoint = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
  const text = formatLength(dimension.length, lengthFormatOptions(context.preferences))
  return labelText(text, midpoint)
}
