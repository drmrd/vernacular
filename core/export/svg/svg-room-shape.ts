import type { Point } from '../../model/types'
import type { RoomSceneNode } from '../../scene/scene-graph'
import { svgElement, svgPolygon } from './svg-document'
import { SVG_PLAN_PALETTE } from './svg-plan-palette'
import type { SvgView } from './svg-view'

/** Decimal places the path numbers are rounded to, as for the other exported coordinates. */
const COORDINATE_PRECISION = 3

function roundedCoordinate(value: number): number {
  return Number(value.toFixed(COORDINATE_PRECISION))
}

/** One closed subpath: a move to the first point, a line to each other point, then close. */
function closedSubpath(ring: readonly Point[]): string {
  const [first, ...rest] = ring.map(
    (point) => `${roundedCoordinate(point.x)} ${roundedCoordinate(point.y)}`,
  )
  return `M${first}${rest.map((point) => ` L${point}`).join('')} Z`
}

/**
 * The room's floor as SVG markup. An uncut room is one filled polygon of its outline. A room
 * that a stack cuts is one even-odd path with a subpath for each outline and hole of the floor
 * that is left, so the stack shows as a hole. A room the stack covers whole has no floor to draw
 * and gives an empty string.
 */
export function svgRoomShape(room: RoomSceneNode, view: SvgView): string {
  const fill = SVG_PLAN_PALETTE.roomFill
  // room.id already carries the `room:` scene-node prefix (see scene-graph).
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  if (room.cut === undefined) {
    const projected = room.polygon.map((point) => view.project(point))
    return svgPolygon(projected, { fill, 'data-node-id': room.id })
  }
  if (room.cut.plan.length === 0) return ''
  const subpaths = room.cut.plan
    .flatMap((piece) => [piece.outline, ...piece.holes])
    .map((ring) => closedSubpath(ring.map((point) => view.project(point))))
  return svgElement('path', {
    fill,
    'fill-rule': 'evenodd',
    d: subpaths.join(' '),
    'data-node-id': room.id,
  })
  /* eslint-enable @typescript-eslint/naming-convention */
}
