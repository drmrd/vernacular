import {
  boundsInsidePolygon,
  formatArea,
  interiorRowPoints,
  planBoundsOf,
  polygonCrossesBounds,
  roomFloor,
  roomInteriorPoint,
  roomLabelAnchor,
  type PlanBounds,
  type PlanRegion,
  type Point,
  type RoomSceneNode,
  type UnitPreferences,
} from '../../core'

import { LABEL_FONT_SIZE_PX, LABEL_LINE_HEIGHT_PX } from './label-constants'
import { worldToScreen, type Viewport } from './viewport'

export interface RoomLabelContent {
  name: string | undefined
  area: string
  anchor: Point
}

export interface RoomLabelOptions {
  preferences: UnitPreferences
}

export function roomLabelContent(room: RoomSceneNode, options: RoomLabelOptions): RoomLabelContent {
  return {
    name: room.name,
    area: formatArea(room.area, options.preferences),
    anchor: roomLabelAnchor(room),
  }
}

/**
 * Average glyph advance as a fraction of the font's pixel size for the canvas
 * label face (12px sans-serif). A deterministic stand-in for canvas
 * `measureText`, which is absent from the drawing-context fake and varies across
 * platforms. Estimating width from this constant keeps label placement a pure
 * function of its inputs.
 */
const AVERAGE_GLYPH_ADVANCE_RATIO = 0.55

/**
 * Estimate the axis-aligned on-screen box a label occupies, centered on
 * `anchor` (center/middle alignment). Width is estimated deterministically from
 * `text` and `font.sizePx` via an average-glyph-advance model, not from a canvas
 * `measureText`, so the box is a pure function of its inputs.
 */
export function labelBox(text: string, anchor: Point, font: { sizePx: number }): PlanBounds {
  const width = AVERAGE_GLYPH_ADVANCE_RATIO * font.sizePx * text.length
  const height = font.sizePx
  const halfWidth = width / 2
  const halfHeight = height / 2
  return {
    min: { x: anchor.x - halfWidth, y: anchor.y - halfHeight },
    max: { x: anchor.x + halfWidth, y: anchor.y + halfHeight },
  }
}

/**
 * How much of the room's on-screen footprint a label line may consume on either
 * axis and still count as a fit. A label spanning the room edge-to-edge reads as
 * cramped, so a line must seat within this fraction of the footprint.
 */
const LABEL_FIT_RATIO = 0.9

/**
 * The placement decision for a room's name and area block. `kind` summarizes the
 * outcome; `showName` and `showArea` say which lines the draw path paints, centered on `anchor`,
 * a point of the plan.
 *
 * Unnamed-room contract: a room whose `content.name` is `undefined` has no name
 * line to paint, so `showName` is never `true` for it and its `kind` is never
 * `name-only`. Such a room shows at most its area: `area-only` when the area
 * string fits the footprint, otherwise `hidden`. This keeps the draw path from
 * ever calling `fillText` with an absent name.
 */
export interface RoomLabelPlacement {
  kind: 'full' | 'name-only' | 'area-only' | 'hidden'
  showName: boolean
  showArea: boolean
  anchor: Point
}

function hiddenPlacement(anchor: Point): RoomLabelPlacement {
  return { kind: 'hidden', showName: false, showArea: false, anchor }
}

/** The space a room gives its label on the screen at the current zoom. */
interface RoomLabelSpace {
  viewport: Viewport
  footprint: { width: number; height: number }
  floor: readonly PlanRegion[]
}

/** The room's projected on-screen footprint in pixels, or null for a degenerate polygon. */
function projectedFootprint(
  room: RoomSceneNode,
  viewport: Viewport,
): { width: number; height: number } | null {
  const screenPoints = room.polygon.map((point) => worldToScreen(point, viewport))
  const bounds = planBoundsOf(screenPoints)
  if (bounds === null) {
    return null
  }
  return { width: bounds.max.x - bounds.min.x, height: bounds.max.y - bounds.min.y }
}

/** Whether a single label line of `text` seats within the footprint at the fit ratio. */
function lineFits(text: string, footprint: { width: number; height: number }): boolean {
  const box = labelBox(text, { x: 0, y: 0 }, { sizePx: LABEL_FONT_SIZE_PX })
  const lineWidth = box.max.x - box.min.x
  return lineWidth <= footprint.width * LABEL_FIT_RATIO
}

/** The pieces of the room's floor, projected to the screen. */
function projectedFloor(room: RoomSceneNode, viewport: Viewport): PlanRegion[] {
  const project = (ring: readonly Point[]) => ring.map((point) => worldToScreen(point, viewport))
  return roomFloor(room).map(({ outline, holes }) => ({
    outline: project(outline),
    holes: holes.map(project),
  }))
}

/** Whether a label line of `text` centered on `center` lies wholly on one piece of the floor. */
function lineOnFloor(text: string, center: Point, floor: readonly PlanRegion[]): boolean {
  const box = labelBox(text, center, { sizePx: LABEL_FONT_SIZE_PX })
  return floor.some(
    ({ outline, holes }) =>
      boundsInsidePolygon(box, outline) && !holes.some((hole) => polygonCrossesBounds(hole, box)),
  )
}

/** The screen centers of the name and area rows of a block centered on `anchor`. */
export function labelRowCenters(anchor: Point): { name: Point; area: Point } {
  const halfLineHeight = LABEL_LINE_HEIGHT_PX / 2
  return {
    name: { x: anchor.x, y: anchor.y - halfLineHeight },
    area: { x: anchor.x, y: anchor.y + halfLineHeight },
  }
}

/** Whether the name and the area, centered as one block on `anchor`, both lie on the floor. */
function blockOnFloor(
  lines: { name: string; area: string },
  anchor: Point,
  floor: readonly PlanRegion[],
): boolean {
  const rows = labelRowCenters(anchor)
  return lineOnFloor(lines.name, rows.name, floor) && lineOnFloor(lines.area, rows.area, floor)
}

/** The lines a room label shows when it is centered on the anchor of `content`. */
function placementAtAnchor(content: RoomLabelContent, space: RoomLabelSpace): RoomLabelPlacement {
  const { name, area, anchor } = content
  const { footprint, floor } = space
  const center = worldToScreen(anchor, space.viewport)
  const blockHeight = LABEL_FONT_SIZE_PX + LABEL_LINE_HEIGHT_PX
  const blockFits =
    name !== undefined &&
    lineFits(area, footprint) &&
    blockHeight <= footprint.height * LABEL_FIT_RATIO &&
    blockOnFloor({ name, area }, center, floor)
  if (blockFits) {
    return { kind: 'full', showName: true, showArea: true, anchor }
  }
  if (!lineOnFloor(name ?? area, center, floor)) {
    return hiddenPlacement(anchor)
  }
  // An unnamed room has no name line to paint. Its primary line is the area
  // string itself, so a fit here is an area-only label, never a name-only one.
  return name === undefined
    ? { kind: 'area-only', showName: false, showArea: true, anchor }
    : { kind: 'name-only', showName: true, showArea: false, anchor }
}

function shownLineCount({ showName, showArea }: RoomLabelPlacement): number {
  return Number(showName) + Number(showArea)
}

/** The points of the plan where the label of a room may stand, the preferred ones first. */
function* labelPlaces(room: RoomSceneNode, anchor: Point): Generator<Point> {
  yield anchor
  yield roomInteriorPoint(room) ?? anchor
  yield* roomFloor(room).flatMap(({ outline, holes }) => interiorRowPoints(outline, holes))
}

/** The first of `places` that shows the most lines. No place is tried after one that shows all. */
function fullestPlacement(
  content: RoomLabelContent,
  places: Iterable<Point>,
  space: RoomLabelSpace,
): RoomLabelPlacement {
  const lineCount = content.name === undefined ? 1 : 2
  let fullest = hiddenPlacement(content.anchor)
  for (const anchor of places) {
    const placement = placementAtAnchor({ ...content, anchor }, space)
    if (shownLineCount(placement) > shownLineCount(fullest)) fullest = placement
    if (shownLineCount(fullest) === lineCount) break
  }
  return fullest
}

/**
 * Decide which label lines a room shows at the current zoom, and where. A line shows only when
 * it seats within the room's on-screen footprint and, where it is painted, lies wholly on the
 * floor. The label stands at the room's label anchor, unless another place on the floor has space
 * for more lines. A room with space for both lines keeps the name and the area; one without drops
 * the area, and one with no space for the name is hidden. The decision is a pure function of the
 * room's `worldToScreen`-projected shape and the `labelBox` estimate, with no canvas measurement.
 */
export function roomLabelPlacement(
  room: RoomSceneNode,
  viewport: Viewport,
  options: RoomLabelOptions,
): RoomLabelPlacement {
  const content = roomLabelContent(room, options)
  const footprint = projectedFootprint(room, viewport)
  if (footprint === null || !lineFits(content.name ?? content.area, footprint)) {
    return hiddenPlacement(content.anchor)
  }
  const space = { viewport, footprint, floor: projectedFloor(room, viewport) }
  return fullestPlacement(content, labelPlaces(room, content.anchor), space)
}
