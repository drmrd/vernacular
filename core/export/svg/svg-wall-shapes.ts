import type { FloorWallCut } from '../../scene/wall-cut-of-floor'
import { svgElement } from './svg-document'
import { SVG_PLAN_PALETTE } from './svg-plan-palette'
import { closedSubpath } from './svg-room-shape'
import type { SvgView } from './svg-view'

/**
 * The cut walls of one floor as one filled path. Its rings overlap and all turn the same way, so
 * the nonzero rule fills them whole. One path for the floor leaves no hairline between two walls.
 */
export function svgWallShape({ floorId, solid }: FloorWallCut, view: SvgView): string {
  /* eslint-disable @typescript-eslint/naming-convention -- SVG attribute names are kebab-case per the SVG specification. */
  return svgElement('path', {
    fill: SVG_PLAN_PALETTE.wall,
    'fill-rule': 'nonzero',
    d: solid.map((ring) => closedSubpath(ring.map(view.project))).join(' '),
    'data-floor-id': floorId,
  })
  /* eslint-enable @typescript-eslint/naming-convention */
}
