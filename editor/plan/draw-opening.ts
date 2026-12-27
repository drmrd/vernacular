import {
  openingHeadArcs,
  openingProjectionBox,
  type OpeningHeadArc,
  type OpeningSceneNode,
  type Point,
  type VoidContourKind,
} from '../../core'
import type { PlanDrawingContext } from './draw-plan'
import { openingCorners, swingLeafGeometry } from './opening-geometry'
import { PLAN_INK_EMPHASIS, PLAN_INK_WIDTH } from './plan-ink'
import type { PlanPalette } from './plan-palette'
import { worldToScreen, type Viewport } from './viewport'

/** A scene-graph opening node paired with the render decisions resolved from its element type and the selection. */
export interface DrawableOpening {
  node: OpeningSceneNode
  /** The element type's plan2D.symbol family routine id. */
  symbol: string
  double: boolean
  selected: boolean
  /** The element type's head shape (`scene3D.voidContour`); an absent or rectangular head draws no curved arc. */
  head?: VoidContourKind | undefined
  /** The outline of the stone sill outside the wall face, when the opening has one. */
  sill?: readonly Point[]
}

// The jamb caps close the wall's cut, so they share its cut weight.
const OPENING_INK_WIDTH = PLAN_INK_WIDTH.cut
// The door leaf, its swing arc, and a curved head read as drafting motion
// annotation, lighter than the cut plane the jamb caps sit in.
const OPENING_SYMBOL_INK_WIDTH = PLAN_INK_WIDTH.annotation
// Defined relative to the cut weight, not a literal, so a future retune of the
// cut role keeps the selection highlight reading heavier than the ink it marks.
const OPENING_SELECTION_WIDTH = PLAN_INK_WIDTH.cut + PLAN_INK_EMPHASIS
// The pivot dot radius in screen pixels.
const PIVOT_DOT_RADIUS_PX = 3
const FULL_CIRCLE = Math.PI * 2
// A sliding panel sits a fraction of the wall thickness off the centerline.
const PANEL_OFFSET_FRACTION = 0.25
// The crank tick reaches a fraction of the opening width off the facing face.
const CRANK_TICK_FRACTION = 0.3
const HALF = 0.5

/** The seam plus the viewport and resolved palette colors, the collaborators every routine threads through, bundled so helpers stay within the parameter limit. */
export type JambThickness = (node: OpeningSceneNode, jamb: Point) => number

interface OpeningPainter {
  jambThickness?: JambThickness | undefined
  ctx: PlanDrawingContext
  viewport: Viewport
  /** The drawing ink for jamb caps and family symbols, from the palette wall color. */
  ink: string
  /** The highlight stroke for a selected opening, from the palette selection color. */
  selection: string
}

function add(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y }
}

function scale(v: Point, factor: number): Point {
  return { x: v.x * factor, y: v.y * factor }
}

function facingSign(node: OpeningSceneNode): number {
  return node.orientation.facing === 'positive' ? 1 : -1
}

function hingeSign(node: OpeningSceneNode): number {
  return node.orientation.hinge === 'start' ? -1 : 1
}

function hingeJamb(node: OpeningSceneNode): Point {
  return add(node.center, scale(node.along, hingeSign(node) * node.width * HALF))
}

function otherJamb(node: OpeningSceneNode): Point {
  return add(node.center, scale(node.along, -hingeSign(node) * node.width * HALF))
}

function strokeSegment(painter: OpeningPainter, from: Point, to: Point): void {
  const a = worldToScreen(from, painter.viewport)
  const b = worldToScreen(to, painter.viewport)
  painter.ctx.beginPath()
  painter.ctx.moveTo(a.x, a.y)
  painter.ctx.lineTo(b.x, b.y)
  painter.ctx.stroke()
}

/**
 * Stroke a swing arc centered at the hinge, sweeping from the open leaf end
 * toward the closed-door position. All three world points are projected to
 * screen first, so the y-axis flip and any wall orientation are handled by the
 * `atan2` angles rather than assuming screen axes.
 */
function strokeArc(
  painter: OpeningPainter,
  swing: { hinge: Point; leafEnd: Point; closed: Point; counterclockwise?: boolean | undefined },
): void {
  const center = worldToScreen(swing.hinge, painter.viewport)
  const open = worldToScreen(swing.leafEnd, painter.viewport)
  const closed = worldToScreen(swing.closed, painter.viewport)
  const radius = Math.hypot(open.x - center.x, open.y - center.y)
  const startAngle = Math.atan2(open.y - center.y, open.x - center.x)
  const endAngle = Math.atan2(closed.y - center.y, closed.x - center.x)
  painter.ctx.beginPath()
  painter.ctx.arc(center.x, center.y, radius, startAngle, endAngle, swing.counterclockwise)
  painter.ctx.stroke()
}

/** Stroke a connected open path through the world-space points, projecting each to screen. No `closePath`, so the last point is not joined back to the first. */
function strokePolyline(painter: OpeningPainter, ...points: Point[]): void {
  const screen = points.map((point) => worldToScreen(point, painter.viewport))
  const first = screen[0]
  if (first === undefined) {
    return
  }
  painter.ctx.beginPath()
  painter.ctx.moveTo(first.x, first.y)
  for (const point of screen.slice(1)) {
    painter.ctx.lineTo(point.x, point.y)
  }
  painter.ctx.stroke()
}

function tracePolygon(painter: OpeningPainter, corners: readonly Point[]): void {
  const screen = corners.map((corner) => worldToScreen(corner, painter.viewport))
  const first = screen[0]
  // The guard handles an empty corner list: with no first vertex there is nothing to trace.
  if (first === undefined) {
    return
  }
  painter.ctx.beginPath()
  painter.ctx.moveTo(first.x, first.y)
  for (const point of screen.slice(1)) {
    painter.ctx.lineTo(point.x, point.y)
  }
  painter.ctx.closePath()
}

/**
 * Stroke a jamb cap across the wall at each jamb, closing the break the wall
 * already carries. The wall's poche and face lines stop at these jambs
 * (ADR-0160 decision 4), so nothing is painted over the opening: whatever the
 * canvas drew underneath survives on both sides of the wall's thickness.
 */
function drawJambCaps(painter: OpeningPainter, node: OpeningSceneNode): void {
  painter.ctx.strokeStyle = painter.ink
  painter.ctx.lineWidth = OPENING_INK_WIDTH
  for (const jamb of [hingeJamb(node), otherJamb(node)]) {
    const thickness = painter.jambThickness?.(node, jamb) ?? node.hostThickness
    const across = scale(node.normal, thickness * HALF)
    strokeSegment(painter, add(jamb, scale(across, -1)), add(jamb, across))
  }
}

/** Sets the ink for a door/window symbol stroke: the leaf, its swing arc, or a curved head. */
function setInk(painter: OpeningPainter): void {
  painter.ctx.strokeStyle = painter.ink
  painter.ctx.lineWidth = OPENING_SYMBOL_INK_WIDTH
}

function drawDoorSwing(painter: OpeningPainter, opening: DrawableOpening): void {
  setInk(painter)
  const { node, double } = opening
  const primary = swingLeafGeometry(node, { leaf: 'primary', double })
  strokeSegment(painter, primary.hinge, primary.leafEnd)
  strokeArc(painter, primary)
  if (double) {
    // The secondary leaf mirrors the primary across the opening centerline onto the
    // same facing side, pivoting from the other jamb with the opposite sweep flag.
    const secondary = swingLeafGeometry(node, { leaf: 'secondary', double })
    strokeSegment(painter, secondary.hinge, secondary.leafEnd)
    strokeArc(painter, secondary)
  }
}

function drawDoorSlide(painter: OpeningPainter, opening: DrawableOpening): void {
  const node = opening.node
  setInk(painter)
  const offset = scale(node.normal, facingSign(node) * node.hostThickness * PANEL_OFFSET_FRACTION)
  const start = hingeJamb(node)
  const end = otherJamb(node)
  // A thin panel parallel to the wall, offset to one side.
  tracePolygon(painter, [add(start, offset), add(end, offset), end, start])
  painter.ctx.stroke()
  // A short track line spanning the opening along the wall.
  strokeSegment(painter, start, end)
}

function drawDoorFold(painter: OpeningPainter, opening: DrawableOpening): void {
  const node = opening.node
  setInk(painter)
  const hinge = hingeJamb(node)
  // A two-segment zigzag: out to the fold knuckle on the facing side, then back to the other jamb.
  const knuckle = add(node.center, scale(node.normal, facingSign(node) * node.width * HALF))
  strokePolyline(painter, hinge, knuckle, otherJamb(node))
}

function drawDoorPivot(painter: OpeningPainter, opening: DrawableOpening): void {
  const node = opening.node
  setInk(painter)
  const leaf = swingLeafGeometry(node, { leaf: 'primary' })
  strokeSegment(painter, leaf.hinge, leaf.leafEnd)
  // A filled pivot dot at the hinge.
  const dot = worldToScreen(leaf.hinge, painter.viewport)
  painter.ctx.fillStyle = painter.ink
  painter.ctx.beginPath()
  painter.ctx.arc(dot.x, dot.y, PIVOT_DOT_RADIUS_PX, 0, FULL_CIRCLE)
  painter.ctx.fill()
  // The swing arc.
  strokeArc(painter, leaf)
}

function drawCasedOpening(): void {
  // Cased openings draw nothing beyond the jamb caps. The unused
  // `FamilyRoutine` parameters are omitted because the signature is structurally
  // assignable to it without them.
}

function drawWindowFrame(painter: OpeningPainter, node: OpeningSceneNode): void {
  setInk(painter)
  const start = hingeJamb(node)
  const end = otherJamb(node)
  const half = scale(node.normal, node.hostThickness * HALF)
  // The two frame lines along the wall faces.
  strokeSegment(painter, add(start, scale(half, -1)), add(end, scale(half, -1)))
  strokeSegment(painter, add(start, half), add(end, half))
  // The glazing line spanning jamb to jamb across the gap.
  strokeSegment(painter, start, end)
}

function drawWindowFixed(painter: OpeningPainter, opening: DrawableOpening): void {
  drawWindowFrame(painter, opening.node)
}

function drawWindowCrank(painter: OpeningPainter, opening: DrawableOpening): void {
  const node = opening.node
  drawWindowFrame(painter, node)
  // An opening-direction tick on the facing side.
  const tickEnd = add(
    node.center,
    scale(node.normal, facingSign(node) * node.width * CRANK_TICK_FRACTION),
  )
  strokeSegment(painter, node.center, tickEnd)
}

type FamilyRoutine = (painter: OpeningPainter, opening: DrawableOpening) => void

function familyRoutine(symbol: string): FamilyRoutine | undefined {
  switch (symbol) {
    case 'door-swing':
      return drawDoorSwing
    case 'door-slide':
      return drawDoorSlide
    case 'door-fold':
      return drawDoorFold
    case 'door-pivot':
      return drawDoorPivot
    case 'cased-opening':
      return drawCasedOpening
    case 'window-fixed':
      return drawWindowFixed
    case 'window-crank':
      return drawWindowCrank
    default:
      return undefined
  }
}

/** A head arc with all four reference points lifted from the opening-local frame into world space. */
interface HeadArcWorld {
  center: Point
  from: Point
  to: Point
  crown: Point
}

/** Fold a signed angle delta into `[0, 2pi)`. */
function normalizeAngle(radians: number): number {
  return ((radians % FULL_CIRCLE) + FULL_CIRCLE) % FULL_CIRCLE
}

/** Map an opening-local head point onto the wall axes: `x` along the wall, `y` across it toward the facing side. */
function headPoint(node: OpeningSceneNode, facing: number, local: Point): Point {
  return add(add(node.center, scale(node.along, local.x)), scale(node.normal, facing * local.y))
}

function headArcToWorld(node: OpeningSceneNode, facing: number, arc: OpeningHeadArc): HeadArcWorld {
  return {
    center: headPoint(node, facing, arc.center),
    from: headPoint(node, facing, arc.from),
    to: headPoint(node, facing, arc.to),
    crown: headPoint(node, facing, arc.crown),
  }
}

/**
 * The canvas sweep flag, in projected screen space, that strokes the arc from
 * `from` to `to` passing through `crown`. The crown disambiguates the two arcs
 * between the endpoints: the sweep covers the crown only when it lies within the
 * clockwise span, so the flag flips when the crown is on the far side.
 */
function headSweepCounterclockwise(painter: OpeningPainter, arc: HeadArcWorld): boolean {
  const center = worldToScreen(arc.center, painter.viewport)
  const from = worldToScreen(arc.from, painter.viewport)
  const to = worldToScreen(arc.to, painter.viewport)
  const crown = worldToScreen(arc.crown, painter.viewport)
  const start = Math.atan2(from.y - center.y, from.x - center.x)
  const deltaEnd = normalizeAngle(Math.atan2(to.y - center.y, to.x - center.x) - start)
  const deltaCrown = normalizeAngle(Math.atan2(crown.y - center.y, crown.x - center.x) - start)
  return deltaCrown > deltaEnd
}

/** Stroke the opening's curved head: the arcs its head shape resolves to, springing from the jambs toward the facing side. */
function drawHead(painter: OpeningPainter, opening: DrawableOpening): void {
  const node = opening.node
  const arcs = openingHeadArcs(opening.head, node.width, node.height)
  if (arcs.length === 0) {
    return
  }
  setInk(painter)
  const facing = facingSign(node)
  for (const arc of arcs) {
    const world = headArcToWorld(node, facing, arc)
    strokeArc(painter, {
      hinge: world.center,
      leafEnd: world.from,
      closed: world.to,
      counterclockwise: headSweepCounterclockwise(painter, world),
    })
  }
}

/** Stroke what stands out from a face of the wall, as a line that is open at the face. */
function drawOutline(painter: OpeningPainter, outline: readonly Point[]): void {
  if (outline.length === 0) return
  setInk(painter)
  strokePolyline(painter, ...outline)
}

function drawSelectionHighlight(painter: OpeningPainter, node: OpeningSceneNode): void {
  painter.ctx.strokeStyle = painter.selection
  painter.ctx.lineWidth = OPENING_SELECTION_WIDTH
  tracePolygon(painter, openingCorners(node))
  painter.ctx.stroke()
}

/** Paint one opening in screen space: cap the host wall's break at each jamb, draw the family symbol, then a selection highlight when selected. */
export function drawOpening(
  ctx: PlanDrawingContext,
  opening: DrawableOpening,
  render: { viewport: Viewport; palette: PlanPalette; jambThickness?: JambThickness },
): void {
  const painter: OpeningPainter = {
    ctx,
    jambThickness: render.jambThickness,
    viewport: render.viewport,
    ink: render.palette.wall,
    selection: render.palette.selection,
  }
  drawJambCaps(painter, opening.node)
  const routine = familyRoutine(opening.symbol)
  if (routine !== undefined) {
    routine(painter, opening)
  }
  drawHead(painter, opening)
  drawOutline(painter, openingProjectionBox(opening.node))
  drawOutline(painter, opening.sill ?? [])
  if (opening.selected) {
    drawSelectionHighlight(painter, opening.node)
  }
}
