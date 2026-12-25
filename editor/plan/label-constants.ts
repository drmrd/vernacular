/**
 * The pixel size of the canvas label face. Shared by the painter
 * (`draw-plan.ts`), the placement decision (`room-label.ts`), and the
 * de-confliction layout (`label-layout.ts`) so all three agree on the text,
 * without `editor/plan/draw-plan.ts` leaking into either pure module.
 */
export const LABEL_FONT_SIZE_PX = 12

/**
 * Vertical pixel gap between the name line and the area line. Shared so the
 * painter, the placement, and the layout size the name+area block alike.
 */
export const LABEL_LINE_HEIGHT_PX = 14
