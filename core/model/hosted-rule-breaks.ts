import { drawnBays, slidOntoHostWall, withDrawnCount } from '../bay/bay-placement'
import { requireNoRefusal } from '../bay/bay-rejection'
import { checkBayPlace, checkBaySupport } from '../bay/bay-rules'
import { checkBaySpan } from '../bay/bay-span'
import { checkBayWindows, hostedOn } from '../bay/bay-window-rules'
import { requireClearWall } from '../topology/require-clear-wall'
import { requireHostWall } from '../topology/require-host-wall'
import { requireOpeningWidth } from '../topology/require-opening-width'
import { requireWithinWall } from '../topology/require-within-wall'
import {
  requireOpeningHeadWithinWall,
  requireOpeningHeights,
  requireOpeningProjection,
  requireStoneSizes,
} from './opening-length-rules'
import { breaksOf, pairsOf, refsTo, type RuleBreak } from './rule-break'
import type { Floor, Project, Wall } from './types'

function openingBreaks(floor: Floor, { meta }: Project): RuleBreak[] {
  const { walls } = floor
  return floor.openings.flatMap((opening) =>
    breaksOf(
      refsTo('opening', opening),
      () => requireHostWall(floor, opening),
      () => requireOpeningWidth(opening, { walls, units: meta.units }),
      () => requireWithinWall(opening, walls),
      () => requireOpeningHeights(opening),
      () => requireOpeningHeadWithinWall(opening, floor.defaultCeilingHeight),
      () => requireOpeningProjection(opening.projection ?? 0),
      ...[opening.sill, opening.lintel].flatMap((part) =>
        part?.kind === 'stone' ? [() => requireStoneSizes(part)] : [],
      ),
    ),
  )
}

/** What a bay breaks by itself. What it shares its wall with is left to `sharedWallBreaks`. */
function bayBreaks(floor: Floor, { floors }: Project): RuleBreak[] {
  const clearFloor = { ...floor, openings: [], bays: [] }
  return (floor.bays ?? []).flatMap((bay) =>
    breaksOf(
      refsTo('bay', bay),
      () => {
        requireNoRefusal(checkBayPlace(withDrawnCount(bay), clearFloor))
        requireNoRefusal(checkBayWindows(hostedOn(bay, floor)))
      },
      () => requireNoRefusal(checkBaySupport(bay, floor, floors)),
    ),
  )
}

/** The openings and the bays that take the same stretch of the wall, two at a time. */
function sharedWallBreaks(wall: Wall, floor: Floor): RuleBreak[] {
  const openings = floor.openings.filter((opening) => opening.hostWallId === wall.id)
  const bays = (floor.bays ?? []).filter((bay) => bay.hostWallId === wall.id)
  return [
    ...pairsOf(openings).flatMap(([one, other]) =>
      breaksOf(refsTo('opening', one, other), () =>
        requireClearWall(one, { ...floor, openings: [other], bays: [] }),
      ),
    ),
    ...openings.flatMap((opening) =>
      bays.flatMap((bay) =>
        breaksOf([...refsTo('opening', opening), ...refsTo('bay', bay)], () =>
          requireClearWall(opening, { ...floor, openings: [], bays: [bay] }),
        ),
      ),
    ),
    ...pairsOf(bays).flatMap(([one, other]) =>
      breaksOf(refsTo('bay', one, other), () => {
        const others = drawnBays({ ...floor, openings: [], bays: [other] })
        const drawn = slidOntoHostWall(one, floor)
        requireNoRefusal(checkBaySpan(drawn, { walls: [], openings: [], bays: others }))
      }),
    ),
  ]
}

/** The breaks of what the walls of the floor host: its openings and its bays. */
export function hostedRuleBreaks(floor: Floor, project: Project): RuleBreak[] {
  return [
    ...openingBreaks(floor, project),
    ...bayBreaks(floor, project),
    ...floor.walls.flatMap((wall) => sharedWallBreaks(wall, floor)),
  ]
}
