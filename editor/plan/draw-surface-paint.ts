import {
  WALL_NODE_PREFIX,
  pathEnd,
  pathStart,
  surfaceTintHex,
  type Point,
  type SurfaceRef,
  type SurfaceTreatment,
  type WallSceneNode,
} from '../../core'
import type { PlanDrawingContext } from './draw-plan'
import { PLAN_INK_EMPHASIS, PLAN_INK_OVERLAY_WIDTH, PLAN_INK_WIDTH } from './plan-ink'
import { worldToScreen, type Viewport } from './viewport'
import { wallFaceStrips, type StripReach, type StripWalls } from './wall-face-strips'

// The brass accent of the active surface and the highlighted face. Distinct from any treatment color.
const ACTIVE_HIGHLIGHT_COLOR = '#b5894a'
const ACTIVE_HIGHLIGHT_WIDTH = PLAN_INK_OVERLAY_WIDTH
// How much of a finish shows past the face line, which covers the start of the strip with half its ink.
const FINISH_PAST_INK_PX = 3
const FINISH_REACH_PX = PLAN_INK_WIDTH.cut / 2 + FINISH_PAST_INK_PX
// The highlight stands against the outer edge of the finish, so the finish stays in view.
const HIGHLIGHT_REACH_PX = FINISH_REACH_PX + PLAN_INK_OVERLAY_WIDTH + PLAN_INK_EMPHASIS

/** The walls to paint plus the lookups that resolve each face treatment and the active surface. */
export interface SurfacePaintLayer {
  /** The runs that the centerline of the active wall is stroked over. */
  walls: readonly WallSceneNode[]
  /** The wall network that the strips beside the faces are cut from. */
  stripWalls: StripWalls
  /** RAW wall id (no `wall:` prefix) + side -> treatment, or undefined when unpainted. */
  treatmentForFace: (wallId: string, side: 'left' | 'right') => SurfaceTreatment | undefined
  activeSurface: SurfaceRef | null
  /**
   * The wall face to highlight on top, drawn even when that face is unpainted.
   *
   * Optional (unlike the required `activeSurface`) because not every caller supplies a
   * hover/selection highlight target yet. This reflects incremental delivery of the inspector
   * finish-chip link, not a deliberate API asymmetry; callers without a highlight omit the field.
   */
  highlightedSurface?: SurfaceRef | null
  viewport: Viewport
}

/** The drawing context and viewport bundled so helpers stay within the parameter limit. */
interface SurfacePainter {
  ctx: PlanDrawingContext
  viewport: Viewport
}

/** The raw wall id with the `wall:` scene-node prefix that `deriveWallNode` always prepends removed. */
function rawWallId(wall: WallSceneNode): string {
  return wall.id.slice(WALL_NODE_PREFIX.length)
}

/** Stroke a single screen-space segment from `from` to `to`, like `strokeFaceLine` in draw-plan.ts. */
function strokeSegment(painter: SurfacePainter, from: Point, to: Point): void {
  const a = worldToScreen(from, painter.viewport)
  const b = worldToScreen(to, painter.viewport)
  painter.ctx.beginPath()
  painter.ctx.moveTo(a.x, a.y)
  painter.ctx.lineTo(b.x, b.y)
  painter.ctx.stroke()
}

/** Fill one ring as its own closed path. */
function fillRing(painter: SurfacePainter, ring: readonly Point[], color: string): void {
  const { ctx, viewport } = painter
  ctx.fillStyle = color
  ctx.beginPath()
  ring.forEach((point, index) => {
    const { x, y } = worldToScreen(point, viewport)
    if (index === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.closePath()
  ctx.fill()
}

/** Two distances from a wall face on the screen, as plan millimeters at the current zoom. */
function reachInPlan({ viewport }: SurfacePainter, fromPx: number, toPx: number): StripReach {
  return { fromMm: fromPx / viewport.scale, toMm: toPx / viewport.scale }
}

/** Fill the strip of each face that has a treatment, from its face line outward. */
function drawFinishes(painter: SurfacePainter, layer: SurfacePaintLayer): void {
  const { stripWalls, treatmentForFace } = layer
  const strips = wallFaceStrips(
    stripWalls,
    reachInPlan(painter, 0, FINISH_REACH_PX),
    ({ wallId, side }) => treatmentForFace(wallId, side) !== undefined,
  )
  for (const { wallId, side, ring } of strips) {
    const treatment = treatmentForFace(wallId, side) as SurfaceTreatment
    fillRing(painter, ring, surfaceTintHex(treatment))
  }
}

/**
 * Stroke the brass accent centerline over the runs owned by the active wall,
 * including its openings.
 */
function drawActiveHighlight(painter: SurfacePainter, layer: SurfacePaintLayer): void {
  const active = layer.activeSurface
  if (active?.kind !== 'wall-face') return
  for (const wall of layer.walls) {
    if (rawWallId(wall) !== active.wallId) continue
    painter.ctx.strokeStyle = ACTIVE_HIGHLIGHT_COLOR
    painter.ctx.lineWidth = ACTIVE_HIGHLIGHT_WIDTH
    const path = wall.path
    strokeSegment(painter, pathStart(path), pathEnd(path))
  }
}

/** Mark the highlighted wall face with a brass strip, even when that face is unpainted. */
function drawHighlightedFace(painter: SurfacePainter, layer: SurfacePaintLayer): void {
  const highlighted = layer.highlightedSurface
  if (highlighted?.kind !== 'wall-face') return
  const strips = wallFaceStrips(
    layer.stripWalls,
    reachInPlan(painter, FINISH_REACH_PX, HIGHLIGHT_REACH_PX),
    ({ wallId, side }) => wallId === highlighted.wallId && side === highlighted.side,
  )
  for (const { ring } of strips) fillRing(painter, ring, ACTIVE_HIGHLIGHT_COLOR)
}

/** Paint each finished wall face as a strip beside it, then mark the active and highlighted faces. */
export function drawSurfacePaint(ctx: PlanDrawingContext, layer: SurfacePaintLayer): void {
  const painter: SurfacePainter = { ctx, viewport: layer.viewport }
  drawFinishes(painter, layer)
  drawActiveHighlight(painter, layer)
  drawHighlightedFace(painter, layer)
}
