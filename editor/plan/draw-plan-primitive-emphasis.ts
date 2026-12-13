// Strokes the outline of selected plan primitives a second time, in the emphasis color.

import type { PlacedPlanPrimitive } from '../../core'
import type { PlanDrawingContext } from './draw-plan'
import { strokeInk, tracePath } from './draw-plan-primitives'
import { PLAN_INK_EMPHASIS, PLAN_INK_WIDTH } from './plan-ink'
import { PLAN_LAYER_INK_ROLE } from './plan-primitive-inks'
import type { Viewport } from './viewport'

export interface PlanPrimitiveEmphasis {
  readonly primitives: readonly PlacedPlanPrimitive[]
  readonly color: string
  readonly viewport: Viewport
}

/** Stroke each primitive's outline in the emphasis color, one step heavier than its layer, keeping its dash. Fills are not drawn again, so a kind drawn only with unstroked fills gets no selection mark. */
export function drawPlanPrimitiveEmphasis(
  ctx: PlanDrawingContext,
  emphasis: PlanPrimitiveEmphasis,
): void {
  for (const { primitive } of emphasis.primitives) {
    if (!primitive.style.stroke) continue
    tracePath(ctx, primitive.points, emphasis.viewport)
    if (primitive.shape === 'polygon') ctx.closePath()
    strokeInk(ctx, {
      color: emphasis.color,
      width: PLAN_INK_WIDTH[PLAN_LAYER_INK_ROLE[primitive.layer]] + PLAN_INK_EMPHASIS,
      dash: !!primitive.style.dash,
    })
  }
}
