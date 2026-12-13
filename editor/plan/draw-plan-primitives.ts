// Draws the plan primitives that element kinds contribute, one layer at a time.

import { planPrimitivesInLayer, type PlacedPlanPrimitive, type PlanLayer } from '../../core'
import type { PlanDrawingContext } from './draw-plan'
import { PLAN_INK_WIDTH } from './plan-ink'
import type { PlanPalette } from './plan-palette'
import { PLAN_LAYER_INK_ROLE, planInkColor } from './plan-primitive-inks'
import { worldToScreen, type Viewport } from './viewport'

export interface PlanPrimitivesDrawing {
  primitives: readonly PlacedPlanPrimitive[]
  layer: PlanLayer
  viewport: Viewport
  palette: PlanPalette
}

type PolygonPrimitive = Extract<PlacedPlanPrimitive['primitive'], { shape: 'polygon' }>

function drawPolygon(
  ctx: PlanDrawingContext,
  polygon: PolygonPrimitive,
  drawing: PlanPrimitivesDrawing,
): void {
  ctx.beginPath()
  polygon.points.forEach((point, index) => {
    const screen = worldToScreen(point, drawing.viewport)
    if (index === 0) ctx.moveTo(screen.x, screen.y)
    else ctx.lineTo(screen.x, screen.y)
  })
  ctx.closePath()
  const { fill, stroke } = polygon.style
  if (fill) {
    ctx.fillStyle = planInkColor(fill, drawing.palette)
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = planInkColor(stroke, drawing.palette)
    ctx.lineWidth = PLAN_INK_WIDTH[PLAN_LAYER_INK_ROLE[drawing.layer]]
    ctx.stroke()
  }
}

export function drawPlanPrimitives(ctx: PlanDrawingContext, drawing: PlanPrimitivesDrawing): void {
  for (const { primitive } of planPrimitivesInLayer(drawing.primitives, drawing.layer)) {
    if (primitive.shape === 'polygon') drawPolygon(ctx, primitive, drawing)
  }
}
