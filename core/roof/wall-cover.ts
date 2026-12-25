import { atHeight, type RoofPoint } from './roof-body'
import type { RoofGutterParts } from './roof-gutters'

/** Convex pieces of either winding, heights in millimeters above the host floor. */
export type WallCover = readonly (readonly RoofPoint[])[]

interface DrawnRoof {
  planes: readonly { readonly pieces: WallCover }[]
  gutters: Pick<RoofGutterParts, 'floors'>
}

/**
 * The surface a roof puts over walls (ADR-0297): what it draws facing up, which is its roofing and
 * the floors of its box gutters. Two pieces can lie over one point, and the lower one counts there.
 */
export function wallCoverOf({ planes, gutters }: DrawnRoof): WallCover {
  return [
    ...planes.flatMap(({ pieces }) => pieces),
    ...gutters.floors.map(({ corners, height }) =>
      corners.map((corner) => atHeight(corner, height)),
    ),
  ]
}
