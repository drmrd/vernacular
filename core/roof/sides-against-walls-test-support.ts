import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Floor, Point, Project, Wall } from '../model/types'

export const GROUND_FLOOR_ID = 'floor-ground'
export const UPPER_FLOOR_ID = 'floor-upper'
export const TOP_FLOOR_ID = 'floor-top'
export const ANNEX_FLOOR_ID = 'floor-annex'
export const HALL_FLOOR_ID = 'floor-hall'
export const HALL_CEILING_HEIGHT_MM = 6000
export const STORY_HEIGHT_MM = 3000
export const CEILING_HEIGHT_MM = 2700
/** The top of an upper-story wall: the story height plus the ceiling height. */
export const UPPER_WALL_TOP_MM = STORY_HEIGHT_MM + CEILING_HEIGHT_MM
const WALL_THICKNESS_MM = 200
// The block's wall center lines, 100 mm inside its outer faces 0..8000 by 0..6000.
const WEST = 100
const SOUTH = 100
const EAST = 7900
const NORTH = 5900

export function at(x: number, y: number): Point {
  return { x, y }
}

function wallBetween(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id, thickness: WALL_THICKNESS_MM })
}

/** A closed ring of walls along the given center-line corners. */
export function ringOfWalls(prefix: string, corners: readonly Point[]): Wall[] {
  return corners.map((corner, index) =>
    wallBetween(`${prefix}-${index}`, corner, corners[(index + 1) % corners.length]!),
  )
}

/**
 * The invented block: outer faces 0..8000 by 0..6000, walls 200 mm thick on center lines 100 mm
 * inside. The east wall runs in the given stretches (by default one, end to end) so a test can
 * split it or leave a gap in it.
 */
export function blockWalls(
  prefix: string,
  eastRuns: readonly (readonly [number, number])[] = [[SOUTH, NORTH]],
): Wall[] {
  const eastWalls = eastRuns.map(([from, to], index) =>
    wallBetween(`${prefix}-east-${index}`, at(EAST, from), at(EAST, to)),
  )
  return [
    wallBetween(`${prefix}-south`, at(WEST, SOUTH), at(EAST, SOUTH)),
    ...eastWalls,
    wallBetween(`${prefix}-north`, at(EAST, NORTH), at(WEST, NORTH)),
    wallBetween(`${prefix}-west`, at(WEST, NORTH), at(WEST, SOUTH)),
  ]
}

export function groundFloor(walls: Wall[] = [], ceilingHeight = CEILING_HEIGHT_MM): Floor {
  return createFloor('Ground', {
    id: GROUND_FLOOR_ID,
    elevation: 0,
    defaultCeilingHeight: ceilingHeight,
    walls,
  })
}

export function upperFloor(walls: Wall[] = []): Floor {
  return createFloor('Upper', {
    id: UPPER_FLOOR_ID,
    elevation: STORY_HEIGHT_MM,
    defaultCeilingHeight: CEILING_HEIGHT_MM,
    walls,
  })
}

/** The third story, one story height above the upper floor. */
export function topFloor(walls: Wall[] = []): Floor {
  return createFloor('Top', {
    id: TOP_FLOOR_ID,
    elevation: STORY_HEIGHT_MM * 2,
    defaultCeilingHeight: CEILING_HEIGHT_MM,
    walls,
  })
}

/** A second floor at the elevation of the upper floor, as a split-level house has. */
export function annexFloor(walls: Wall[] = []): Floor {
  return createFloor('Annex', {
    id: ANNEX_FLOOR_ID,
    elevation: STORY_HEIGHT_MM,
    defaultCeilingHeight: CEILING_HEIGHT_MM,
    walls,
  })
}

/** A second floor at the elevation of the ground floor, whose walls rise to a tall hall ceiling. */
export function tallHallFloor(walls: Wall[] = []): Floor {
  return createFloor('Hall', {
    id: HALL_FLOOR_ID,
    elevation: 0,
    defaultCeilingHeight: HALL_CEILING_HEIGHT_MM,
    walls,
  })
}

/** One wall on the south center line of the block, between the given x positions. */
export function southWall(id: string, fromX: number, toX: number): Wall {
  return wallBetween(id, at(fromX, SOUTH), at(toX, SOUTH))
}

export function projectOf(...floors: Floor[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = floors
  return project
}

/** The two-story block, the same walls on both floors. */
export function twoStoryBlock(): Project {
  return projectOf(groundFloor(blockWalls('ground')), upperFloor(blockWalls('upper')))
}

/** A roof of eaves over the corners, edge `edge-N` starting at corner N, with no plate height. */
export function roofOver(corners: readonly Point[]): Roof {
  return {
    id: 'roof-1',
    outline: corners.map((start, index) => ({ id: `edge-${index}`, start, kind: 'eave' })),
    pitch: 0.75,
    overhang: 400,
    rakeOverhang: 300,
  }
}

/**
 * The same roof with its outline stored the other way round. Each side keeps its own id: the
 * side from one corner to the next now starts at the corner that ended it.
 */
export function storedClockwise(roof: Roof): Roof {
  const [first, ...rest] = roof.outline
  if (first === undefined) throw new Error('The roof has no edges')
  const reversed = [...rest].reverse()
  const outline = [first, ...reversed].map((edge, index, all) => {
    const side = all[(index + 1) % all.length] ?? edge
    return { ...edge, id: side.id, kind: side.kind }
  })
  return { ...roof, outline }
}

function turnedPoint(point: Point, radians: number): Point {
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return at(point.x * cos - point.y * sin, point.x * sin + point.y * cos)
}

/** The project and roof turned together about the origin. */
export function turnedBy(
  project: Project,
  roof: Roof,
  radians: number,
): { project: Project; roof: Roof } {
  const floors = project.floors.map((floor) => ({
    ...floor,
    walls: floor.walls.map((wall) => ({
      ...wall,
      start: turnedPoint(wall.start, radians),
      end: turnedPoint(wall.end, radians),
    })),
  }))
  const outline = roof.outline.map((edge) => ({ ...edge, start: turnedPoint(edge.start, radians) }))
  return { project: { ...project, floors }, roof: { ...roof, outline } }
}
