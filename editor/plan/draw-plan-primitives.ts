// Draws the plan primitives that element kinds contribute, one layer at a time.

import {
  planPrimitivesInLayer,
  type PlacedPlanPrimitive,
  type PlanLayer,
  type PlanPrimitive,
  type PlanStyle,
  type Point,
} from '../../core'
import type { PlanDrawingContext } from './draw-plan'
import { PLAN_INK_WIDTH } from './plan-ink'
import type { PlanPalette } from './plan-palette'
import { HIDDEN_LINE_DASH_PX, PLAN_LAYER_INK_ROLE, planInkColor } from './plan-primitive-inks'
import { worldToScreen, type Viewport } from './viewport'

export interface PlanPrimitivesDrawing {
  primitives: readonly PlacedPlanPrimitive[]
  layer: PlanLayer
  viewport: Viewport
  palette: PlanPalette
}

type PolygonPrimitive = Extract<PlanPrimitive, { shape: 'polygon' }>
type PolylinePrimitive = Extract<PlanPrimitive, { shape: 'polyline' }>

export function tracePath(
  ctx: PlanDrawingContext,
  points: readonly Point[],
  viewport: Viewport,
): void {
  ctx.beginPath()
  points.forEach((point, index) => {
    const screen = worldToScreen(point, viewport)
    if (index === 0) ctx.moveTo(screen.x, screen.y)
    else ctx.lineTo(screen.x, screen.y)
  })
}

function strokePath(
  ctx: PlanDrawingContext,
  style: PlanStyle,
  drawing: PlanPrimitivesDrawing,
): void {
  if (!style.stroke) return
  ctx.strokeStyle = planInkColor(style.stroke, drawing.palette)
  ctx.lineWidth = PLAN_INK_WIDTH[PLAN_LAYER_INK_ROLE[drawing.layer]]
  if (style.dash) ctx.setLineDash(HIDDEN_LINE_DASH_PX)
  ctx.stroke()
  if (style.dash) ctx.setLineDash([])
}

function drawPolygon(
  ctx: PlanDrawingContext,
  polygon: PolygonPrimitive,
  drawing: PlanPrimitivesDrawing,
): void {
  tracePath(ctx, polygon.points, drawing.viewport)
  ctx.closePath()
  if (polygon.style.fill) {
    ctx.fillStyle = planInkColor(polygon.style.fill, drawing.palette)
    ctx.fill()
  }
  strokePath(ctx, polygon.style, drawing)
}

function drawPolyline(
  ctx: PlanDrawingContext,
  polyline: PolylinePrimitive,
  drawing: PlanPrimitivesDrawing,
): void {
  tracePath(ctx, polyline.points, drawing.viewport)
  strokePath(ctx, polyline.style, drawing)
}

export function drawPlanPrimitives(ctx: PlanDrawingContext, drawing: PlanPrimitivesDrawing): void {
  for (const { primitive } of planPrimitivesInLayer(drawing.primitives, drawing.layer)) {
    switch (primitive.shape) {
      case 'polygon':
        drawPolygon(ctx, primitive, drawing)
        break
      case 'polyline':
        drawPolyline(ctx, primitive, drawing)
        break
      default: {
        const unhandled: never = primitive
        return unhandled
      }
    }
  }
}
