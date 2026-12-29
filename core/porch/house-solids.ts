import { expandBays } from '../bay/bay-expansion'
import { chimneyExtent, NO_ROOF_OVER } from '../chimney/chimney-extent'
import { chimneyFootprintCorners } from '../chimney/chimney-footprint'
import { convexHull } from '../geometry/convex-hull'
import { pathEnd, pathStart, wallPath } from '../geometry/wall-path'
import { DEFAULT_FLOOR_SLAB_THICKNESS_MM } from '../model/floor-rules'
import { resolveGradeElevation } from '../model/site'
import { standsOverStory } from '../model/story-below'
import type { Floor, Point, Project } from '../model/types'
import { floorStructureDepthOverFloorBelow } from '../scene/floor-slab'
import { wallBodyOutlines } from '../topology/wall-ground'
import { floorNetworkFor } from '../topology/wall-network-memo'

export type HouseSolidKind = 'bay' | 'wall' | 'chimney'

/** A part of the house that porch steps cannot run through (ADR-0333). */
export interface HouseSolid {
  readonly kind: HouseSolidKind
  /** Id of the bay, the wall, or the chimney. */
  readonly id: string
  /** Convex, counterclockwise, in plan millimeters. */
  readonly footprint: readonly Point[]
  /** World heights in millimeters. */
  readonly bottom: number
  readonly top: number
}

export type House = Pick<Project, 'floors' | 'site' | 'chimneys'>

/** World heights in millimeters of what stands on one floor. */
interface StoryHeights {
  /** Where a part that hangs, or that stands over another story, starts. */
  readonly underside: number
  /** Where a part that stands on what is below the floor starts. */
  readonly base: number
  readonly top: number
}

function storyHeights({ floors, site }: House, floor: Floor): StoryHeights {
  const grade = resolveGradeElevation(site)
  const structureDepth =
    floorStructureDepthOverFloorBelow(floors, floor) ?? DEFAULT_FLOOR_SLAB_THICKNESS_MM
  const underside = floor.elevation - structureDepth
  return {
    underside,
    base: standsOverStory(floors, floor, grade) ? underside : Math.min(underside, grade),
    top: floor.elevation + floor.defaultCeilingHeight,
  }
}

function wallSolids(floor: Floor, { base, top }: StoryHeights): HouseSolid[] {
  const outlines = wallBodyOutlines(floorNetworkFor(floor))
  return floor.walls.map(({ id }) => ({
    kind: 'wall',
    id,
    footprint: outlines.get(id) as readonly Point[],
    bottom: base,
    top,
  }))
}

/**
 * The bays that are drawn, each with the space inside its facets. A facet under a drawn wall has no
 * outline of its own, so the ends of its center line keep the space inside it.
 */
function baySolids(floor: Floor, { underside, base, top }: StoryHeights): HouseSolid[] {
  const outlines = wallBodyOutlines(floorNetworkFor(floor))
  const { placed, walls } = expandBays(floor)
  return placed.map(({ bay }) => {
    const facets = walls.filter(({ bayId }) => bayId === bay.id)
    const corners = facets.flatMap((facet) => {
      const path = wallPath(facet)
      return [pathStart(path), pathEnd(path), ...(outlines.get(facet.id) as readonly Point[])]
    })
    return {
      kind: 'bay',
      id: bay.id,
      footprint: convexHull(corners),
      bottom: bay.support === 'bracket' ? underside : base,
      top,
    }
  })
}

/** The stacks, without one whose base floor is not in the project, which has no extent. */
function chimneySolids({ floors, site, chimneys = [] }: House): HouseSolid[] {
  const context = {
    floors,
    gradeElevation: resolveGradeElevation(site),
    roofHeightAt: NO_ROOF_OVER,
  }
  return chimneys
    .filter(({ baseFloorId }) => floors.some(({ id }) => id === baseFloorId))
    .map((chimney) => {
      const { bottomWorld, topWorld } = chimneyExtent(chimney, context)
      return {
        kind: 'chimney',
        id: chimney.id,
        footprint: chimneyFootprintCorners(chimney),
        bottom: bottomWorld,
        top: topWorld,
      }
    })
}

/**
 * The walls, bays, and chimney stacks of all floors, with their heights. What stands on the ground
 * is solid down to the grade, also where the 3D view draws no foundation. An opening does not make
 * a way through a wall. A wall that nothing is built for gives no solid.
 */
export function houseSolids(house: House): readonly HouseSolid[] {
  const onFloors = house.floors.flatMap((floor) => {
    const heights = storyHeights(house, floor)
    return [...wallSolids(floor, heights), ...baySolids(floor, heights)]
  })
  return [...onFloors, ...chimneySolids(house)].filter(({ footprint }) => footprint.length > 0)
}
