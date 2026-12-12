import type { PlanInk, PlanLayer } from '../../elements/plan-primitive'
import { WALL_INK } from './svg-document'

const LIGHT_LINE_INK = '#888888'

/** Colors shared by the plan SVG export. */
export const SVG_PLAN_PALETTE = {
  wall: WALL_INK,
  /** Room fill color, mirroring the on-screen room fill (redeclared in core). */
  roomFill: '#eef2f6',
  cutFill: '#d9cdb4',
  lightLine: LIGHT_LINE_INK,
} as const

export const SVG_PLAN_INK_COLOR: Readonly<Record<PlanInk, string>> = {
  outline: SVG_PLAN_PALETTE.wall,
  cutFill: SVG_PLAN_PALETTE.cutFill,
  hiddenLine: SVG_PLAN_PALETTE.wall,
  lightHiddenLine: SVG_PLAN_PALETTE.lightLine,
}

const AT_WALLS_WIDTH_MM = 20
const BELOW_WALLS_WIDTH_MM = 15
const ABOVE_WALLS_WIDTH_MM = 10
const ANNOTATION_WIDTH_MM = 10

export const SVG_PLAN_LAYER_STROKE_WIDTH_MM: Readonly<Record<PlanLayer, number>> = {
  belowWalls: BELOW_WALLS_WIDTH_MM,
  atWalls: AT_WALLS_WIDTH_MM,
  aboveWalls: ABOVE_WALLS_WIDTH_MM,
  annotation: ANNOTATION_WIDTH_MM,
}

const HIDDEN_LINE_DASH_LENGTH_MM = 150
const HIDDEN_LINE_GAP_LENGTH_MM = 100

export const SVG_HIDDEN_LINE_DASH_MM: readonly [number, number] = [
  HIDDEN_LINE_DASH_LENGTH_MM,
  HIDDEN_LINE_GAP_LENGTH_MM,
]
