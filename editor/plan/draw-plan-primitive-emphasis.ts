// Strokes the outline of selected plan primitives a second time, in the emphasis color.

import type { PlacedPlanPrimitive } from '../../core'
import type { PlanDrawingContext } from './draw-plan'
import { tracePath } from './draw-plan-primitives'
import { PLAN_INK_EMPHASIS, PLAN_INK_WIDTH } from './plan-ink'
import { HIDDEN_LINE_DASH_PX, PLAN_LAYER_INK_ROLE } from './plan-primitive-inks'
import type { Viewport } from './viewport'

export interface PlanPrimitiveEmphasis {
  readonly primitives: readonly PlacedPlanPrimitive[]
  readonly color: string
  readonly viewport: Viewport
}

/** Stroke each primitive's outline in the emphasis color, one step heavier than its layer, keeping its dash. Fills are not drawn again. */
export function drawPlanPrimitiveEmphasis(
  ctx: PlanDrawingContext,
  emphasis: PlanPrimitiveEmphasis,
): void {
  for (const { primitive } of emphasis.primitives) {
    if (!primitive.style.stroke) continue
    tracePath(ctx, primitive.points, emphasis.viewport)
    if (primitive.shape === 'polygon') ctx.closePath()
    ctx.strokeStyle = emphasis.color
    ctx.lineWidth = PLAN_INK_WIDTH[PLAN_LAYER_INK_ROLE[primitive.layer]] + PLAN_INK_EMPHASIS
    if (primitive.style.dash) ctx.setLineDash(HIDDEN_LINE_DASH_PX)
    ctx.stroke()
    if (primitive.style.dash) ctx.setLineDash([])
  }
}
