// Maps the core plan inks and layers to canvas palette colors and line weights.

import type { PlanInk, PlanLayer } from '../../core'
import type { PlanInkRole } from './plan-ink'
import type { PlanPalette } from './plan-palette'

export const PLAN_INK_PALETTE_FIELD: Readonly<Record<PlanInk, keyof PlanPalette>> = {
  outline: 'wall',
  cutFill: 'poche',
  hiddenLine: 'wall',
  lightHiddenLine: 'lightLine',
  surfaceFill: 'surfaceFill',
}

export const PLAN_LAYER_INK_ROLE: Readonly<Record<PlanLayer, PlanInkRole>> = {
  belowRooms: 'annotation',
  belowWalls: 'fixture',
  atWalls: 'cut',
  aboveWalls: 'annotation',
  annotation: 'annotation',
}

const DASH_ON_PX = 6
const DASH_OFF_PX = 4

export const HIDDEN_LINE_DASH_PX: readonly [number, number] = [DASH_ON_PX, DASH_OFF_PX]

export function planInkColor(ink: PlanInk, palette: PlanPalette): string {
  return palette[PLAN_INK_PALETTE_FIELD[ink]]
}
