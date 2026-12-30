import { describe, expect, it } from 'vitest'
import {
  HOUSE_CEILING_HEIGHT_MM,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  SAMPLE_BAY_OUTER_CORNERS,
  southBay,
  STOREY_MM,
  UPPER_FLOOR_ID,
  upperWalls,
} from '../bay/bay-house-test-support'
import { chimneyExtent, NO_ROOF_OVER } from '../chimney/chimney-extent'
import { chimneyFootprintCorners } from '../chimney/chimney-footprint'
import { pointInPolygon, polygonArea } from '../geometry/polygon'
import type { Bay } from '../model/bay'
import { createChimney, createOpening, createWall } from '../model/factories'
import type { Floor, Point, Project, Wall } from '../model/types'
import { houseSolids, type HouseSolid, type HouseSolidKind } from './house-solids'

const GRADE_MM = -900
const HALF_WALL_MM = 75
/** A floor with no floor under it is taken to be this thick. */
const LOWEST_FLOOR_UNDERSIDE_MM = -250
const CELLAR_ELEVATION_MM = -2688
const CELLAR_CEILING_MM = 2438

const THICK_WALL_MM = 300

function thickWall(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id, thickness: THICK_WALL_MM })
}

/** Where a wall of 300 and two walls of 150 meet at one point. */
const THREE_WAY_WALLS = [
  thickWall('mainS', { x: 0, y: 0 }, { x: 8000, y: 0 }),
  houseWall('thin', { x: 8000, y: 0 }, { x: 12000, y: 0 }),
  houseWall('wing', { x: 8000, y: 0 }, { x: 8000, y: -4000 }),
]

/** A house with walls of 300, and an addition with walls of 150 that starts at its corner. */
const ADDITION_WALLS = [
  ...houseWalls().map((wall) => ({ ...wall, thickness: THICK_WALL_MM })),
  houseWall('addS', { x: 8000, y: 0 }, { x: 12000, y: 0 }),
  houseWall('addE', { x: 12000, y: 0 }, { x: 12000, y: 4000 }),
  houseWall('addN', { x: 12000, y: 4000 }, { x: 8000, y: 4000 }),
]

/** A wall of 300, and then a wall of 150 along it that starts 1000 mm before its end. */
const PARTLY_UNDER_WALLS = [
  thickWall('thick', { x: 0, y: 0 }, { x: 5000, y: 0 }),
  houseWall('thin', { x: 4000, y: 0 }, { x: 9000, y: 0 }),
]

const STACK = createChimney({
  id: 'stack',
  position: { x: 2800, y: -380 },
  width: 610,
  depth: 610,
  baseFloorId: 'ground',
})

function onGrade(project: Project, gradeElevation = GRADE_MM): Project {
  return { ...project, site: { gradeElevation } }
}

function house(bays: readonly Bay[] = [], gradeElevation = GRADE_MM): Project {
  return onGrade(houseProject(houseFloor(bays)), gradeElevation)
}

function upperFloor(bays: readonly Bay[] = []): Floor {
  return houseFloor(bays, { id: UPPER_FLOOR_ID, elevation: STOREY_MM, walls: upperWalls() })
}

function cellar(): Floor {
  return houseFloor([], {
    id: 'cellar',
    elevation: CELLAR_ELEVATION_MM,
    defaultCeilingHeight: CELLAR_CEILING_MM,
    walls: houseWalls().map((wall) => ({ ...wall, id: `cellar-${wall.id}` })),
  })
}

function ofKind(solids: readonly HouseSolid[], kind: HouseSolidKind): HouseSolid[] {
  return solids.filter((solid) => solid.kind === kind)
}

function solidOf(project: Project, id: string): HouseSolid {
  const found = houseSolids(project).find((solid) => solid.id === id)
  if (found === undefined) throw new Error(`no solid with the id ${id}`)
  return found
}

function idsOf(solids: readonly HouseSolid[]): string[] {
  return solids.map(({ id }) => id).sort()
}

function near({ x, y }: Point): Point {
  return { x: expect.closeTo(x, 3) as number, y: expect.closeTo(y, 3) as number }
}

describe('the walls among the solids of a house', () => {
  it('are each a solid from the grade to the wall tops', () => {
    const solids = houseSolids(house())

    expect(idsOf(solids)).toEqual(['east', 'north', 'south', 'west'])
    for (const solid of solids) {
      expect(solid).toMatchObject({
        kind: 'wall',
        bottom: GRADE_MM,
        top: HOUSE_CEILING_HEIGHT_MM,
      })
    }
  })

  it('cover the thickness of the wall in plan', () => {
    const across = solidOf(house(), 'south').footprint.map(({ y }) => y)

    expect(Math.min(...across)).toBeCloseTo(-HALF_WALL_MM, 3)
    expect(Math.max(...across)).toBeCloseTo(HALF_WALL_MM, 3)
  })

  it.each([
    { label: 'two thinner walls meet a thick one', walls: THREE_WAY_WALLS, id: 'thin' },
    { label: 'a thinner addition starts at a corner', walls: ADDITION_WALLS, id: 'addS' },
    {
      label: 'a thinner wall lies partly under a thick one',
      walls: PARTLY_UNDER_WALLS,
      id: 'thin',
    },
  ])('stay within the faces of a wall where $label', ({ walls, id }) => {
    const project = onGrade(houseProject(houseFloor([], { walls })))

    const across = solidOf(project, id).footprint.map(({ y }) => y)

    expect(Math.min(...across)).toBeCloseTo(-HALF_WALL_MM, 3)
    expect(Math.max(...across)).toBeCloseTo(HALF_WALL_MM, 3)
  })

  it('stay the same with a door in one of them', () => {
    const door = createOpening({
      id: 'door-1',
      type: 'door',
      hostWallId: 'south',
      position: 4000,
      width: 900,
    })
    const pierced = onGrade(houseProject(houseFloor([], { openings: [door] })))

    expect(houseSolids(pierced)).toEqual(houseSolids(house()))
  })

  it('give nothing for a wall of no length', () => {
    const point = { x: 500, y: 500 }
    const walls = [...houseWalls(), houseWall('point', point, point)]

    const solids = houseSolids(onGrade(houseProject(houseFloor([], { walls }))))

    expect(idsOf(solids)).toEqual(['east', 'north', 'south', 'west'])
  })
})

describe('a bay among the solids of a house', () => {
  it('adds one solid that holds its outer corners and the space inside its facets', () => {
    const bays = ofKind(houseSolids(house([southBay()])), 'bay')

    expect(bays).toHaveLength(1)
    expect(bays[0]).toMatchObject({ id: 'bay-1', bottom: GRADE_MM, top: HOUSE_CEILING_HEIGHT_MM })
    expect(bays[0]?.footprint).toEqual(expect.arrayContaining(SAMPLE_BAY_OUTER_CORNERS.map(near)))
    expect(pointInPolygon({ x: 4000, y: -300 }, bays[0]?.footprint ?? [])).toBe(true)
  })

  it.each([
    { label: 'on brackets, at the underside of its floor', support: 'bracket', grade: GRADE_MM },
    { label: 'over a grade above that underside, there too', support: undefined, grade: -100 },
    { label: 'on brackets over such a grade, there too', support: 'bracket', grade: -100 },
  ] as const)('ends a bay $label', ({ support, grade }) => {
    const bay = southBay(support === undefined ? {} : { support })

    expect(solidOf(house([bay], grade), 'bay-1').bottom).toBe(LOWEST_FLOOR_UNDERSIDE_MM)
  })

  it('ends the walls too at the underside of the floor when the grade is above it', () => {
    expect(solidOf(house([], -100), 'south').bottom).toBe(LOWEST_FLOOR_UNDERSIDE_MM)
  })

  it('reaches the underside of the floor in a project with no site', () => {
    const project = houseProject(houseFloor([southBay()]))

    expect(solidOf(project, 'bay-1').bottom).toBe(LOWEST_FLOOR_UNDERSIDE_MM)
  })

  it('gives nothing for a bay that is not drawn', () => {
    const tooDeep = southBay({ id: 'broken', position: 2000, depth: 1200 })
    const sound = southBay({ id: 'sound', position: 6000 })

    const solids = houseSolids(house([tooDeep, sound]))

    expect(idsOf(ofKind(solids, 'bay'))).toEqual(['sound'])
  })

  it('holds only its own facets where the wall has another bay', () => {
    const west = southBay({ id: 'west-bay', position: 2000 })
    const east = southBay({ id: 'east-bay', position: 6000 })

    const both = house([west, east])

    expect(solidOf(both, 'west-bay').footprint).toEqual(
      solidOf(house([west]), 'west-bay').footprint,
    )
    expect(solidOf(both, 'east-bay').footprint).toEqual(
      solidOf(house([east]), 'east-bay').footprint,
    )
  })
})

describe('the solids of a house with another floor', () => {
  it.each([
    { label: 'a bay that stands', changes: {} },
    { label: 'a bay on brackets', changes: { support: 'bracket' } },
  ] as const)('start an upper story at its underside, with $label', ({ changes }) => {
    const bay = southBay({ hostWallId: 'upper-south', ...changes })
    const project = onGrade(houseProject(houseFloor(), upperFloor([bay])))
    // The floor structure of the upper story reaches down to the wall tops of the story below.
    const upper = { bottom: HOUSE_CEILING_HEIGHT_MM, top: STOREY_MM + HOUSE_CEILING_HEIGHT_MM }

    expect(solidOf(project, 'upper-south')).toMatchObject(upper)
    expect(solidOf(project, 'bay-1')).toMatchObject(upper)
  })

  it('reach the grade past a cellar that hardly stands above it', () => {
    const project = onGrade(houseProject(cellar(), houseFloor([southBay()])))

    expect(solidOf(project, 'bay-1').bottom).toBe(GRADE_MM)
    expect(solidOf(project, 'south').bottom).toBe(GRADE_MM)
  })

  it('end at the underside of a floor that stands over a raised cellar', () => {
    const project = onGrade(houseProject(cellar(), houseFloor([southBay()])), -1700)

    expect(solidOf(project, 'bay-1').bottom).toBe(LOWEST_FLOOR_UNDERSIDE_MM)
    expect(solidOf(project, 'south').bottom).toBe(LOWEST_FLOOR_UNDERSIDE_MM)
  })
})

describe('a chimney stack among the solids of a house', () => {
  it('is its footprint over the height of the stack', () => {
    const project = { ...house(), chimneys: [STACK] }
    const { bottomWorld, topWorld } = chimneyExtent(STACK, {
      floors: project.floors,
      gradeElevation: GRADE_MM,
      roofHeightAt: NO_ROOF_OVER,
    })

    const stack = solidOf(project, 'stack')

    expect(stack).toMatchObject({ kind: 'chimney', bottom: bottomWorld, top: topWorld })
    expect(stack.footprint).toHaveLength(4)
    expect(stack.footprint).toEqual(expect.arrayContaining(chimneyFootprintCorners(STACK)))
  })

  it('is left out when its base floor is not in the project, and the rest stay', () => {
    const lost = { ...STACK, id: 'lost', baseFloorId: 'gone' }
    const project = { ...house(), chimneys: [lost, STACK] }

    const solids = houseSolids(project)

    expect(idsOf(ofKind(solids, 'chimney'))).toEqual(['stack'])
    expect(ofKind(solids, 'wall')).toHaveLength(4)
  })
})

/** The same house with each wall drawn the other way round, so outside is the positive side. */
function drawnClockwise(walls: readonly Wall[]): Wall[] {
  return [...walls].reverse().map((wall) => ({ ...wall, start: wall.end, end: wall.start }))
}

describe('the footprints of the solids of a house', () => {
  it.each([
    { label: 'counterclockwise', walls: houseWalls(), side: 'negative' },
    { label: 'clockwise', walls: drawnClockwise(houseWalls()), side: 'positive' },
  ] as const)('run counterclockwise for a house drawn $label', ({ walls, side }) => {
    const floor = houseFloor([southBay({ side })], { walls })

    const solids = houseSolids({ ...onGrade(houseProject(floor)), chimneys: [STACK] })

    expect(solids).toHaveLength(6)
    for (const { footprint } of solids) expect(polygonArea([...footprint])).toBeGreaterThan(0)
    expect(ofKind(solids, 'bay')[0]?.footprint).toEqual(
      expect.arrayContaining(SAMPLE_BAY_OUTER_CORNERS.map(near)),
    )
  })
})
