import type { PlanInk, PlanLayer } from '../../elements/plan-primitive'
import { WALL_INK } from './svg-document'

/** Colors of the walls, openings, rooms, and element primitives of the plan SVG export. */
export const SVG_PLAN_PALETTE: {
  readonly wall: string
  readonly roomFill: string
  readonly cutFill: string
  readonly surfaceFill: string
  readonly lightLine: string
} = {
  wall: WALL_INK,
  /** Room fill color, matching the on-screen room fill. */
  roomFill: '#eef2f6',
  /** Cut-element fill, mirroring the on-screen plan wall poche. */
  cutFill: '#d9cdb4',
  /** Fill of a built surface such as a porch deck, lighter than the cut fill. */
  surfaceFill: '#e4e8ec',
  lightLine: '#888888',
}

/** Maps each plan ink to its palette color. */
export const SVG_PLAN_INK_COLOR: Readonly<Record<PlanInk, string>> = {
  outline: SVG_PLAN_PALETTE.wall,
  cutFill: SVG_PLAN_PALETTE.cutFill,
  hiddenLine: SVG_PLAN_PALETTE.wall,
  lightHiddenLine: SVG_PLAN_PALETTE.lightLine,
  surfaceFill: SVG_PLAN_PALETTE.surfaceFill,
}

const AT_WALLS_WIDTH_MM = 20
const BELOW_WALLS_WIDTH_MM = 15
const ABOVE_WALLS_WIDTH_MM = 10
const ANNOTATION_WIDTH_MM = 10

/** Stroke weight per plan layer, following the layer-to-weight mapping of ADR-0159 and ADR-0261. */
export const SVG_PLAN_LAYER_STROKE_WIDTH_MM: Readonly<Record<PlanLayer, number>> = {
  belowRooms: ABOVE_WALLS_WIDTH_MM,
  belowWalls: BELOW_WALLS_WIDTH_MM,
  atWalls: AT_WALLS_WIDTH_MM,
  aboveWalls: ABOVE_WALLS_WIDTH_MM,
  annotation: ANNOTATION_WIDTH_MM,
}

const HIDDEN_LINE_DASH_LENGTH_MM = 150
const HIDDEN_LINE_GAP_LENGTH_MM = 100

/** Dash and gap lengths for hidden lines, in millimeters. */
export const SVG_HIDDEN_LINE_DASH_MM: readonly [number, number] = [
  HIDDEN_LINE_DASH_LENGTH_MM,
  HIDDEN_LINE_GAP_LENGTH_MM,
]
