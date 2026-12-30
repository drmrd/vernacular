import { requireStackApart } from '../chimney/chimney-overlap'
import { assertValidChimney } from '../chimney/chimney-rules'
import { requirePatternSize } from '../paint/pattern-length-rules'
import { roomIdFromRecord } from '../topology/room-ids'
import { roomElementOf } from '../topology/room-key'
import { requireDimensionLength } from './dimension-rules'
import { requireFloorAbove } from './floor-above'
import { requireCeilingHeight, requireStoryFit } from './floor-rules'
import {
  requireFurnitureElevation,
  requireFurnitureFootprint,
  requireFurnitureHeight,
} from './furniture-rules'
import { hostedRuleBreaks } from './hosted-rule-breaks'
import { requireName } from './name-rules'
import { outlineRuleBreaks } from './outline-rule-breaks'
import { requireReadableColors } from './paint-rules'
import { requireRoomCeilingHeight } from './room-rules'
import { breaksOf, pairsOf, refsTo, type RuleBreak } from './rule-break'
import { resolveGradeElevation } from './site'
import { requireGroundLevel, requireSiteLocation, requireSiteTimezone } from './site-rules'
import { takenIdBreaks } from './taken-ids'
import type { Floor, Project } from './types'
import { checkUnderlayOpacity, requireUnderlayScale } from './underlay-rules'
import { requireWallLength, requireWallThickness } from './wall-rules'

export type { RuleBreak } from './rule-break'

/** The breaks of a floor's own values, and of what each element on it breaks by itself. */
function floorBreaks(floor: Floor, { meta, floors }: Project): RuleBreak[] {
  return [
    ...breaksOf(
      [],
      () => requireName(floor.name),
      () => requireCeilingHeight(floor.defaultCeilingHeight, meta.units),
      () => requireStoryFit(floor, floors),
    ),
    ...floor.walls.flatMap((wall) =>
      breaksOf(
        refsTo('wall', wall),
        () => requireWallLength(wall),
        () => requireWallThickness(wall.thickness),
      ),
    ),
    ...floor.dimensions.flatMap((dimension) =>
      breaksOf(refsTo('dimension', dimension), () => requireDimensionLength(dimension)),
    ),
    ...floor.underlays.flatMap((underlay) =>
      breaksOf(
        refsTo('underlay', underlay),
        () => requireUnderlayScale(underlay.placement.millimetersPerPixel),
        () => checkUnderlayOpacity(underlay.opacity),
      ),
    ),
    ...floor.furniture.flatMap((furniture) =>
      breaksOf(
        refsTo('furniture', furniture),
        () => requireFurnitureFootprint(furniture.footprint),
        () => requireFurnitureHeight(furniture.height),
        () => requireFurnitureElevation(furniture.elevationZ),
      ),
    ),
  ]
}

function projectBreaks({ meta, site, environmentScenes = [] }: Project): RuleBreak[] {
  const latLong = site?.latLong
  return breaksOf(
    [],
    () => requireName(meta.name),
    ...environmentScenes.map(
      ({ name }) =>
        () =>
          requireName(name),
    ),
    ...(latLong === undefined ? [] : [() => requireSiteLocation(latLong)]),
    () => requireSiteTimezone(site?.timezone ?? ''),
    () => requireGroundLevel(resolveGradeElevation(site)),
  )
}

function roomBreaks({ roomRecords = [] }: Project): RuleBreak[] {
  return roomRecords.flatMap(({ id, ceilingHeight }) =>
    ceilingHeight === undefined
      ? []
      : breaksOf([roomElementOf(roomIdFromRecord(id))], () =>
          requireRoomCeilingHeight(ceilingHeight),
        ),
  )
}

/** The breaks of the finishes. The paint map is a value of the project, so they name no element. */
function paintBreaks({ paint = {} }: Project): RuleBreak[] {
  return Object.values(paint).flatMap((treatment) => [
    ...breaksOf([], () => requirePatternSize(treatment, undefined)),
    ...breaksOf([], () => requireReadableColors(treatment)),
  ])
}

/** The breaks of the stairs and the chimney stacks, which belong to no floor. */
function buildingBreaks(project: Project): RuleBreak[] {
  const { floors, stairs, chimneys = [] } = project
  return [
    ...stairs.flatMap((stair) =>
      breaksOf(refsTo('stair', stair), () => requireFloorAbove(stair, floors)),
    ),
    ...chimneys.flatMap((chimney) =>
      breaksOf(refsTo('chimney', chimney), () => assertValidChimney(chimney, floors)),
    ),
    ...pairsOf(chimneys).flatMap(([one, other]) =>
      breaksOf(refsTo('chimney', one, other), () =>
        requireStackApart(one, { ...project, chimneys: [other] }, { ...project, chimneys: [] }),
      ),
    ),
  ]
}

/**
 * What in the stored project breaks which rule, found with the functions that the command handlers
 * refuse by, except that a head above the wall top and a finish color that cannot be read are only
 * reported. An element whose values break several parts of one rule function is listed with the
 * first, as a refused command names it. It changes nothing and never throws for a broken rule.
 */
export function ruleBreaksOf(project: Project): readonly RuleBreak[] {
  return [
    ...projectBreaks(project),
    ...takenIdBreaks(project),
    ...project.floors.flatMap((floor) => [
      ...floorBreaks(floor, project),
      ...hostedRuleBreaks(floor, project),
      ...outlineRuleBreaks(floor),
    ]),
    ...roomBreaks(project),
    ...buildingBreaks(project),
    ...paintBreaks(project),
  ]
}
