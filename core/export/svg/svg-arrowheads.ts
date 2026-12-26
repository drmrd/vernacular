import type { DimensionGeometry } from '../../geometry/dimension'
import type { Point } from '../../model/types'
import { svgLine } from './svg-document'
import { SVG_PLAN_LAYER_STROKE_WIDTH_MM } from './svg-plan-palette'
import type { SvgView } from './svg-view'

/** Dimension line, extension, and arrowhead ink, mirroring the on-screen dimension. */
const DIMENSION_INK = '#222222'

/* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
/** Stroke of the dimension line, its extensions, and its arrowheads. */
export const DIMENSION_STROKE = {
  stroke: DIMENSION_INK,
  'stroke-width': SVG_PLAN_LAYER_STROKE_WIDTH_MM.annotation,
}
/* eslint-enable @typescript-eslint/naming-convention */

/** Arrowhead barb length in world millimeters (SVG user units are millimeters). */
const ARROWHEAD_LENGTH_MM = 120
/** Divisor of pi giving the arrowhead barb half-angle (a 22.5 degree barb). */
const ARROWHEAD_HALF_ANGLE_DIVISOR = 8
/** Half-angle each arrowhead barb is rotated from the dimension line direction. */
const ARROWHEAD_HALF_ANGLE = Math.PI / ARROWHEAD_HALF_ANGLE_DIVISOR

/** Emit two arrowhead barb `<line>`s at each end of the projected dimension line. */
export function dimensionArrowheads(geom: DimensionGeometry, view: SvgView): string[] {
  const start = view.project(geom.lineStart)
  const end = view.project(geom.lineEnd)
  return [...arrowheadBarbs(end, start), ...arrowheadBarbs(start, end)]
}

/** Two short `<line>` barbs at `tip`, opening back toward the line's `other` end. */
function arrowheadBarbs(tip: Point, other: Point): string[] {
  const dx = other.x - tip.x
  const dy = other.y - tip.y
  const length = Math.hypot(dx, dy)
  if (length === 0) {
    return []
  }
  const angle = Math.atan2(dy, dx)
  return [angle - ARROWHEAD_HALF_ANGLE, angle + ARROWHEAD_HALF_ANGLE].map((barbAngle) =>
    arrowheadBarb(tip, barbAngle),
  )
}

/** One arrowhead barb `<line>` from `tip` along `barbAngle` for the barb length. */
function arrowheadBarb(tip: Point, barbAngle: number): string {
  return svgLine({
    x1: tip.x,
    y1: tip.y,
    x2: tip.x + Math.cos(barbAngle) * ARROWHEAD_LENGTH_MM,
    y2: tip.y + Math.sin(barbAngle) * ARROWHEAD_LENGTH_MM,
    attributes: DIMENSION_STROKE,
  })
}
