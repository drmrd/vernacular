import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
  STOREY_MM,
  UPPER_FLOOR_ID,
  upperWalls,
} from '../bay/bay-house-test-support'
import { sampleBoxBay } from '../bay/bay-test-support'
import type { Bay } from '../model/bay'
import type { Porch, PorchCheekWalls, PorchSteps } from '../model/porch'
import type { Chimney, Floor, Point, Project, Wall } from '../model/types'
import { createPorch } from './create-porch'
import type { HouseSolid } from './house-solids'
import { porchContextOf } from './porch-context-of'
import type { PorchContext } from './porch-levels'

export const GRADE_MM = -900
const DECK_DROP_MM = 50
const FLIGHT_WIDTH_MM = 1200
const TREAD_DEPTH_MM = 280
const WALL_THICKNESS_MM = 200
const CELLAR_ELEVATION_MM = -2688
const CELLAR_CEILING_MM = 2438
const BOX_BAY_BESIDE_THE_PORCH_MM = 3600
const SIDE_STEPS_PLACE_MM = 1400
/** The outer face of the south wall of the house, where a porch on that side stops. */
const SOUTH_FACE_MM = -75
const PORCH_EAST_MM = 2000
const PORCH_SOUTH_MM = -2075
const FRONT_PORCH_WEST_MM = 1000
const FRONT_PORCH_EAST_MM = 7000
const FRONT_PORCH_SOUTH_MM = -1275
const NARROW_PORCH_WEST_MM = 800

/** The west, east, south, and north sides of a porch in plan millimeters. */
export type PorchSides = readonly [number, number, number, number]

/** Beside the bays of the south wall, with its north side on the outer face of that wall. */
export const BESIDE: PorchSides = [0, PORCH_EAST_MM, PORCH_SOUTH_MM, SOUTH_FACE_MM]
/** In front of the middle of the south wall, where the front steps run away from the house. */
export const IN_FRONT: PorchSides = [
  FRONT_PORCH_WEST_MM,
  FRONT_PORCH_EAST_MM,
  FRONT_PORCH_SOUTH_MM,
  SOUTH_FACE_MM,
]

/** A flight 1200 wide, on the edge and at the place given. */
export function flight(
  edgeId: string,
  position: number,
  changes: Partial<PorchSteps> = {},
): PorchSteps {
  const plain = { id: 'steps', width: FLIGHT_WIDTH_MM, treadDepth: TREAD_DEPTH_MM }
  return { ...plain, edgeId, position, ...changes }
}

/** Flush with the house wall where the porch is `BESIDE`. */
export const SIDE_STEPS = flight('east', SIDE_STEPS_PLACE_MM)

export function cheekWalls(top: PorchCheekWalls['top'], height: number): PorchCheekWalls {
  return { top, height, thickness: WALL_THICKNESS_MM }
}

/** A porch with these sides and flights, its north side on the house, wound counterclockwise. */
export function porchOf(
  [west, east, south, north]: PorchSides,
  steps: PorchSteps[] = [],
  deckDrop = DECK_DROP_MM,
): Porch {
  const porch = createPorch({
    id: 'porch',
    edges: [
      { id: 'south', start: { x: west, y: south } },
      { id: 'east', start: { x: east, y: south } },
      { id: 'north', start: { x: east, y: north }, kind: 'attached' },
      { id: 'west', start: { x: west, y: north } },
    ],
    deckDrop,
  })
  return { ...porch, steps }
}

export function onGrade(project: Project, gradeElevation = GRADE_MM): Project {
  return { ...project, site: { gradeElevation } }
}

export function house(bays: readonly Bay[] = [], gradeElevation = GRADE_MM): Project {
  return onGrade(houseProject(houseFloor(bays)), gradeElevation)
}

interface HouseParts {
  bays?: Bay[]
  chimneys?: Chimney[]
  walls?: Wall[]
  porches?: Porch[]
}

/** The house with these parts, and on its ground floor the porch beside the bays unless said. */
export function houseWith(parts: HouseParts = {}): Project {
  const { bays = [], chimneys = [], walls = [], porches = [porchOf(BESIDE, [SIDE_STEPS])] } = parts
  const ground = houseFloor(bays, { walls: [...houseWalls(), ...walls], porches })
  return { ...onGrade(houseProject(ground)), chimneys }
}

/** A free wall east of the porch that runs north and ends at this y. */
export function fence(endY: number): Wall {
  return houseWall('fence', { x: 2600, y: -3000 }, { x: 2600, y: endY })
}

export function boxBay(changes: Partial<Bay> = {}): Bay {
  return sampleBoxBay({ side: 'negative', position: BOX_BAY_BESIDE_THE_PORCH_MM, ...changes })
}

/** The house over a cellar with the same walls. */
export function houseOverCellar(bays: readonly Bay[], gradeElevation = GRADE_MM): Project {
  const cellar = houseFloor([], {
    id: 'cellar',
    elevation: CELLAR_ELEVATION_MM,
    defaultCeilingHeight: CELLAR_CEILING_MM,
    walls: houseWalls().map((wall) => ({ ...wall, id: `cellar-${wall.id}` })),
  })
  return onGrade(houseProject(cellar, houseFloor(bays)), gradeElevation)
}

/** A house of two stories, each with these bays. */
export function twoStories(ground: readonly Bay[], upper: readonly Bay[] = []): Project {
  const changes = { id: UPPER_FLOOR_ID, elevation: STOREY_MM, walls: upperWalls() }
  return onGrade(houseProject(houseFloor(ground), houseFloor(upper, changes)))
}

/** The sample bay on the upper floor. */
export function upperBay(changes: Partial<Bay> = {}): Bay {
  return southBay({ hostWallId: 'upper-south', ...changes })
}

/** An L-shaped house whose wing comes forward from x 4000, in front of its south wall. */
export function houseWithWing(): Project {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: -4000 },
    { x: 8000, y: -4000 },
    { x: 8000, y: 6000 },
    { x: 0, y: 6000 },
  ]
  const walls = corners.map((corner, index) =>
    houseWall(`wall-${index}`, corner, corners[(index + 1) % corners.length] as Point),
  )
  return onGrade(houseProject(houseFloor([], { walls })))
}

export function contextOf(project: Project, floorId = HOUSE_FLOOR_ID): PorchContext {
  return porchContextOf(project, project.floors.find(({ id }) => id === floorId) as Floor)
}

/** A solid over a plan rectangle, given by its sides, from below the grade to above the porch. */
export function block(
  [west, east, south, north]: PorchSides,
  changes: Partial<HouseSolid> = {},
): HouseSolid {
  return {
    kind: 'bay',
    id: 'block',
    footprint: [
      { x: west, y: south },
      { x: east, y: south },
      { x: east, y: north },
      { x: west, y: north },
    ],
    bottom: -2000,
    top: 3000,
    ...changes,
  }
}

/** A context on the grade of the house with these solids and no house. */
export function contextWith(...solids: HouseSolid[]): PorchContext {
  return {
    floor: { elevation: 0, defaultCeilingHeight: 2700 },
    gradeElevation: GRADE_MM,
    solids,
  }
}

/** Beside the bays, with a front edge 1200 long and side edges 2000 long. */
export const NARROW_BESIDE: PorchSides = [
  NARROW_PORCH_WEST_MM,
  PORCH_EAST_MM,
  PORCH_SOUTH_MM,
  SOUTH_FACE_MM,
]

/** The porch with these edges against the house, so flights cannot leave them. */
export function attachedAlong(porch: Porch, ...edgeIds: string[]): Porch {
  const outline = porch.outline.map((edge) =>
    edgeIds.includes(edge.id) ? { ...edge, kind: 'attached' as const } : edge,
  )
  return { ...porch, outline }
}

/* eslint-disable no-magic-numbers -- the constants of the generator */
/** Numbers from 0 to 1 that are the same on each run for one seed (mulberry32). */
export function seededNumbers(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}
/* eslint-enable no-magic-numbers */
