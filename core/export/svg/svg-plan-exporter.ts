import { BUILTIN_ELEMENT_KINDS } from '../../elements/builtin-kinds'
import type { ElementKindRegistry } from '../../elements/element-kind'
import type { PlacedPlanPrimitive, PlanLayer } from '../../elements/plan-primitive'
import { dimensionGeometry } from '../../geometry/dimension'
import type { Point, Project } from '../../model/types'
import type { UnitPreferences } from '../../units'
import { preferencesForUnits } from '../../units'
import { deriveSceneGraph } from '../../scene/scene-graph'
import { openingProjectionBox } from '../../scene/opening-projection'
import { sceneGraphOf } from '../../scene/scene-graph-of'
import { scopeSceneGraph } from '../../scene/scene-scope'
import type { DimensionSceneNode, OpeningSceneNode, SceneGraph } from '../../scene/scene-graph'
import { type FloorWallCut, wallCutsByFloor } from '../../scene/wall-cut-of-floor'
import {
  planPrimitivesWithoutLayer,
  planPrimitivesWithoutRoofLines,
} from '../../elements/plan-primitive'
import type { Exporter, ExportResult } from '../exporter'
import { DIMENSION_STROKE, dimensionArrowheads } from './svg-arrowheads'
import { svgDocument, svgGroup, svgLine, svgText } from './svg-document'
import {
  SVG_PLAN_LABEL_FONT_SIZE_MM,
  dimensionLabel,
  roomLabels,
  svgPlanLabels,
} from './svg-plan-labels'
import type { SvgPlanLabel } from './svg-plan-labels'
import { SVG_PLAN_LAYER_STROKE_WIDTH_MM, SVG_PLAN_PALETTE } from './svg-plan-palette'
import { collectDrawnPrimitives, renderPlanPrimitiveLayer } from './svg-plan-primitives'
import { svgRoomShape } from './svg-room-shape'
import { boundsOfPlanContent, createSvgView } from './svg-view'
import type { SvgView } from './svg-view'
import { openingJambPoints } from './svg-wall-gaps'
import { svgWallShape } from './svg-wall-shapes'

/** Room label ink, mirroring the on-screen label color (redeclared in core). */
const LABEL_INK = '#37414d'

/* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
/** Stroke of the cap an opening leaves at each of its jambs. */
const JAMB_STROKE = {
  stroke: SVG_PLAN_PALETTE.wall,
  'stroke-width': SVG_PLAN_LAYER_STROKE_WIDTH_MM.atWalls,
}
/** Stroke of the box outside the wall of a window that projects. */
const OPENING_BOX_STROKE = {
  stroke: SVG_PLAN_PALETTE.wall,
  'stroke-width': SVG_PLAN_LAYER_STROKE_WIDTH_MM.annotation,
}
/* eslint-enable @typescript-eslint/naming-convention */

export interface SvgPlanExportOptions {
  /** Margin around the content in world millimeters. Default 100. */
  marginMm?: number
  /** Unit preferences for area and length text. Defaults to the project's units. */
  preferences?: UnitPreferences
  /** The ids of the floors to draw. Default: every floor. */
  floorIds?: readonly string[] | undefined
  /** False leaves out the room labels and the dimensions. Default true. */
  annotations?: boolean
  /** False leaves out the roof lines and the whole of a lower roof. Default true. */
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
    const preferences = options?.preferences ?? preferencesForUnits(project.meta.units)
    const labels = showsAnnotations(options) ? svgPlanLabels(graph, preferences) : []
    const walls = wallCutsByFloor(graph)
    const view = createSvgView(boundsOfPlanContent({ graph, walls, drawn, labels }), options)
    const context: SvgPlanContext = { view, preferences }
    const primitiveLayer = (layer: PlanLayer): string[] =>
      renderPlanPrimitiveLayer(drawn, layer, view)
    const annotationLayers = showsAnnotations(options)
      ? [
          renderRoomLabels(graph, context),
          // Dimensions are annotation overlays painted above the plan.
          renderDimensions(graph, context),
          ...primitiveLayer('annotation'),
        ]
      : []
    const body = svgGroup(
      [
        ...primitiveLayer('belowRooms'),
        renderRooms(graph, context),
        ...primitiveLayer('belowWalls'),
        renderWalls(walls, context),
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

/** The primitives left once the roof lines and the annotation that `options` switch off are dropped. */
function withoutSwitchedOffLayers(
  placed: readonly PlacedPlanPrimitive[],
  options: SvgPlanExportOptions | undefined,
): readonly PlacedPlanPrimitive[] {
  const shown = options?.roofLines === false ? planPrimitivesWithoutRoofLines(placed) : placed
  return showsAnnotations(options) ? shown : planPrimitivesWithoutLayer(shown, 'annotation')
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

/** Whether the plan draws the room labels, dimensions, and annotation: yes unless switched off. */
function showsAnnotations(options: SvgPlanExportOptions | undefined): boolean {
  return options?.annotations !== false
}

/**
 * The graph the plan draws: only the nodes of the listed floors, and no dimensions
 * when annotations are off, so neither widens the view.
 */
function narrowGraph(graph: SceneGraph, options: SvgPlanExportOptions | undefined): SceneGraph {
  const scoped = scopeSceneGraph(graph, (floorId) => isDrawnFloor(floorId, options))
  return sceneGraphOf({
    ...scoped,
    dimensions: showsAnnotations(options) ? scoped.dimensions : [],
  })
}

/** Render the cut walls of every floor as one shape, wrapped in a walls layer group. */
function renderWalls(walls: readonly FloorWallCut[], { view }: SvgPlanContext): string {
  const shapes = walls.map((floor) => svgWallShape(floor, view))
  /* eslint-disable-next-line @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(shapes, { 'data-layer': 'walls' })
}

/** Render every opening as its jamb caps, wrapped in an openings layer group. */
function renderOpenings(graph: SceneGraph, context: SvgPlanContext): string {
  const groups = graph.openings.map((opening) => renderOpening(opening, context))
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(groups, { 'data-layer': 'openings' })
  /* eslint-enable @typescript-eslint/naming-convention */
}

/**
 * Render one opening as its two jamb caps, and the box outside the wall of a window that projects.
 *
 * The wall shape already breaks at the opening's jambs (see `cutWallsOfFloor`),
 * so the opening itself paints nothing over the plan beneath it; it only caps the
 * break. The coarse per-family glyph (swing leaf, window frame lines) is deferred
 * per Decision 4: registry-driven symbol classification is an editor/bridge
 * concern, and no committed test drives a glyph this slice.
 */
function renderOpening(opening: OpeningSceneNode, context: SvgPlanContext): string {
  // opening.id already carries the `opening:` scene-node prefix (see scene-graph).
  const parts = [...openingJambs(opening, context), ...openingBoxLines(opening, context)]
  /* eslint-disable-next-line @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(parts, { 'data-node-id': opening.id })
}

/** One `<line>` for each side of the box an opening stands out in; none when it does not project. */
function openingBoxLines(opening: OpeningSceneNode, context: SvgPlanContext): string[] {
  const outline = openingProjectionBox(opening)
  return outline.slice(1).map((to, index) =>
    svgLineWorld(context, {
      from: outline[index] as Point,
      to,
      attributes: OPENING_BOX_STROKE,
    }),
  )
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
    attributes: JAMB_STROKE,
  })
}

/** Translate `origin` along unit `direction` by `distance` (world millimeters). */
function translate(origin: Point, direction: Point, distance: number): Point {
  return { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance }
}

/** Render every room as its projected fill shape, wrapped in a rooms layer group. */
function renderRooms(graph: SceneGraph, context: SvgPlanContext): string {
  const shapes = graph.rooms.map((room) => svgRoomShape(room, context.view))
  /* eslint-disable-next-line @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(shapes, { 'data-layer': 'rooms' })
}

/** Render every room's name and area labels, wrapped in a labels layer group painted last. */
function renderRoomLabels(graph: SceneGraph, context: SvgPlanContext): string {
  const labels = graph.rooms
    .flatMap((room) => roomLabels(room, context.preferences))
    .map((label) => labelText(label, context))
  /* eslint-disable-next-line @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(labels, { 'data-layer': 'room-labels' })
}

/** Emit a centered `<text>` line styled like the on-screen room label. */
function labelText({ text, at }: SvgPlanLabel, { view }: SvgPlanContext): string {
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgText(text, view.project(at), {
    fill: LABEL_INK,
    'font-size': SVG_PLAN_LABEL_FONT_SIZE_MM,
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
  const fragments = [
    svgLineWorld(context, { from: geom.lineStart, to: geom.lineEnd, attributes: DIMENSION_STROKE }),
    svgLineWorld(context, {
      from: geom.extensionStart[0],
      to: geom.extensionStart[1],
      attributes: DIMENSION_STROKE,
    }),
    svgLineWorld(context, {
      from: geom.extensionEnd[0],
      to: geom.extensionEnd[1],
      attributes: DIMENSION_STROKE,
    }),
    ...dimensionArrowheads(geom, context.view),
    labelText(dimensionLabel(dimension, context.preferences), context),
  ]
  // dimension.id already carries the `dimension:` scene-node prefix (see scene-graph).
  /* eslint-disable-next-line @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgGroup(fragments, { 'data-node-id': dimension.id })
}
