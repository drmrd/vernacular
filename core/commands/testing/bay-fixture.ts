// A bay for the extensions fixture, built by hand so that the fixture does not depend on the
// function that creates bays.

import type { Bay } from '../../model/bay'

const BAY_DEPTH_MM = 450
const WINDOW_HEIGHT_MM = 1500
const WINDOW_SILL_MM = 600
const JAMB_MM = 150
const WINDOW_TYPE = 'double-hung-window'
const FACET_COUNT = 3

/** Adds the extensions value and the unknown probe key that the fixture puts on every carrier. */
type Probe = <T extends object>(value: T, carrier: string) => T

/**
 * A bay on the positive side of a wall, with the default window and a probed entry and
 * window setting on each of its three facets. The caller places it clear of any opening.
 */
function fixtureBay(
  host: { id: string; hostWallId: string },
  place: { position: number; width: number; sideAngle?: number },
  probed: Probe,
): Bay {
  const setting = { type: WINDOW_TYPE, height: WINDOW_HEIGHT_MM, sillHeight: WINDOW_SILL_MM }
  const entry = (facet: number) => {
    const name = `${host.id}/facet-${String(facet)}`
    return probed({ window: probed({ ...setting }, `${name}/window`) }, name)
  }
  return probed(
    {
      id: host.id,
      type: place.sideAngle === undefined ? 'box-bay' : 'canted-bay',
      hostWallId: host.hostWallId,
      position: place.position,
      side: 'positive',
      width: place.width,
      depth: BAY_DEPTH_MM,
      ...(place.sideAngle !== undefined && { sideAngle: place.sideAngle }),
      glazing: { ...setting, jamb: JAMB_MM },
      facets: Array.from({ length: FACET_COUNT }, (_, facet) => entry(facet)),
    },
    host.id,
  )
}

const MAIN_BAY_POSITION_MM = 2900
const MAIN_BAY_WIDTH_MM = 1800
const MAIN_BAY_SIDE_ANGLE_DEGREES = 45
const SPARE_BAY_POSITION_MM = 2400
const SPARE_BAY_WIDTH_MM = 800

/** The ids that place the two bays: the bays themselves and the walls that host them. */
interface BayIds {
  mainBay: string
  spareBay: string
  mainWall: string
  sideWall: string
}

/** The main bay on the main wall, clear of its opening, and a spare bay on the side wall. */
export function fixtureBays(ids: BayIds, probed: Probe): Bay[] {
  return [
    fixtureBay(
      { id: ids.mainBay, hostWallId: ids.mainWall },
      {
        position: MAIN_BAY_POSITION_MM,
        width: MAIN_BAY_WIDTH_MM,
        sideAngle: MAIN_BAY_SIDE_ANGLE_DEGREES,
      },
      probed,
    ),
    fixtureBay(
      { id: ids.spareBay, hostWallId: ids.sideWall },
      { position: SPARE_BAY_POSITION_MM, width: SPARE_BAY_WIDTH_MM },
      probed,
    ),
  ]
}
