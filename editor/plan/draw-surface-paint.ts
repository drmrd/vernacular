import {
  pathEnd,
  pathStart,
  surfaceTintHex,
  type Point,
  type SurfaceRef,
  type SurfaceTreatment,
  type WallSceneNode,
} from '../../core'
import type { PlanDrawingContext } from './draw-plan'
import { tracePath } from './draw-plan-primitives'
import { markOf, type FaceMark } from './marked-faces'
import { PLAN_INK_EMPHASIS, PLAN_INK_OVERLAY_WIDTH, PLAN_INK_WIDTH } from './plan-ink'
import { strippedWallId } from './plan-wall-graph'
import type { Viewport } from './viewport'
import type { StoryOutdoorFaces, WallFaceFinish } from './wall-face-finish'
import { wallFaceStrips, type StripReach, type StripWalls } from './wall-face-strips'

// The brass accent of the active surface and the highlighted face. Distinct from any treatment color.
const ACTIVE_HIGHLIGHT_COLOR = '#b5894a'
const ACTIVE_HIGHLIGHT_WIDTH = PLAN_INK_OVERLAY_WIDTH
// How much of a finish shows past the face line, which covers the start of the strip with half its ink.
const FINISH_PAST_INK_PX = 3
const FINISH_REACH_PX = PLAN_INK_WIDTH.cut / 2 + FINISH_PAST_INK_PX
// The marks stand against the outer edge of the finish, so the finish stays in view.
const ACTIVE_REACH_PX = FINISH_REACH_PX + PLAN_INK_OVERLAY_WIDTH
const HIGHLIGHT_REACH_PX = ACTIVE_REACH_PX + PLAN_INK_EMPHASIS

/** The walls to paint plus the lookups that resolve each face treatment and the active surface. */
export interface SurfacePaintLayer {
  /** The runs that the centerline of the active wall is stroked over. */
  walls: readonly WallSceneNode[]
  /** The wall network that the strips beside the faces are cut from. */
  stripWalls: StripWalls
  /** The finish that a side of a wall shows at a distance along the wall. */
  treatmentForFace: WallFaceFinish
  activeSurface: SurfaceRef | null
  /**
   * The wall face to highlight on top, drawn even when that face is unpainted.
   *
   * Optional (unlike the required `activeSurface`) because not every caller supplies a
   * hover/selection highlight target yet. This reflects incremental delivery of the inspector
   * finish-chip link, not a deliberate API asymmetry; callers without a highlight omit the field.
   */
  highlightedSurface?: SurfaceRef | null
  /**
   * The outdoor faces that the marks follow. Without them an exterior region or a story has no
   * mark.
   */
  outdoor?: StoryOutdoorFaces | null
  viewport: Viewport
}

/** The drawing context and viewport bundled so helpers stay within the parameter limit. */
interface SurfacePainter {
  ctx: PlanDrawingContext
  viewport: Viewport
}

/** Stroke a single segment from `from` to `to`, given in plan millimeters. */
function strokeSegment(painter: SurfacePainter, from: Point, to: Point): void {
  tracePath(painter.ctx, [from, to], painter.viewport)
  painter.ctx.stroke()
}

/** Fill one ring as its own closed path. */
function fillRing(painter: SurfacePainter, ring: readonly Point[], color: string): void {
  const { ctx, viewport } = painter
  ctx.fillStyle = color
  tracePath(ctx, ring, viewport)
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
    ({ wallId, side, alongMm }) => treatmentForFace(wallId, side, alongMm) !== undefined,
  )
  for (const { wallId, side, alongMm, ring } of strips) {
    const treatment = treatmentForFace(wallId, side, alongMm) as SurfaceTreatment
    fillRing(painter, ring, surfaceTintHex(treatment))
  }
}

/**
 * Stroke the brass accent centerline over the runs owned by the wall of an active whole side,
 * including its openings. A region of a side has a strip in its place.
 */
function drawActiveCenterline(painter: SurfacePainter, layer: SurfacePaintLayer): void {
  const active = layer.activeSurface
  if (active?.kind !== 'wall-face' || active.region !== undefined) return
  for (const wall of layer.walls) {
    if (strippedWallId(wall) !== active.wallId) continue
    painter.ctx.strokeStyle = ACTIVE_HIGHLIGHT_COLOR
    painter.ctx.lineWidth = ACTIVE_HIGHLIGHT_WIDTH
    const path = wall.path
    strokeSegment(painter, pathStart(path), pathEnd(path))
  }
}

/** Fill a brass strip past the finish, out to `reachPx`, along each marked face, painted or not. */
function fillMark(
  painter: SurfacePainter,
  stripWalls: StripWalls,
  { mark, reachPx }: { mark: FaceMark | null; reachPx: number },
): void {
  if (mark === null) return
  const strips = wallFaceStrips(stripWalls, reachInPlan(painter, FINISH_REACH_PX, reachPx), mark)
  for (const { ring } of strips) fillRing(painter, ring, ACTIVE_HIGHLIGHT_COLOR)
}

/** Mark the faces that the active surface reaches, then the highlighted face with a heavier mark. */
function drawMarks(painter: SurfacePainter, layer: SurfacePaintLayer): void {
  const { stripWalls, activeSurface, highlightedSurface, outdoor = null } = layer
  fillMark(painter, stripWalls, {
    mark: markOf(activeSurface, outdoor, 'active'),
    reachPx: ACTIVE_REACH_PX,
  })
  fillMark(painter, stripWalls, {
    mark: markOf(highlightedSurface, outdoor, 'highlighted'),
    reachPx: HIGHLIGHT_REACH_PX,
  })
}

/**
 * Paint each finished wall face as a strip beside it, then mark the active surface and the
 * highlighted face.
 */
export function drawSurfacePaint(ctx: PlanDrawingContext, layer: SurfacePaintLayer): void {
  const painter: SurfacePainter = { ctx, viewport: layer.viewport }
  drawFinishes(painter, layer)
  drawActiveCenterline(painter, layer)
  drawMarks(painter, layer)
}
