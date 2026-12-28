import { describe, expect, it } from 'vitest'

import {
  createSceneGraphDeriver,
  deriveSceneGraph,
  moveWallEndpoint,
  setPorchRoofGutters,
  type Floor,
  type Opening,
  type Project,
  type RoofEdgeKind,
  type SceneGraph,
} from '../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { boxRoof } from '../../core/commands/testing/box-roof'
import { projectDispatcher } from '../../core/commands/testing/sample-results'
import {
  PORCH_GUTTER,
  withPorchGutters,
  withStoredValues,
} from '../../core/porch/porch-gutter-samples-test-support'
import { doorWith, windowWith } from '../../core/scene/opening-stones-test-support'

import {
  frontPorch,
  gardenWall,
  houseRoof,
  houseWithPorch,
  porchToTheWing,
  topOver,
  wallNodeOf,
} from '../../core/scene/walls-beside-porches-test-support'
import {
  cutWallTops,
  linesDrawnAlongTheRoof,
  meshesAboveTheRoof,
  meshesWithAWrongTop,
} from './walls-under-roofs-test-support'

const GARDEN_X_MM = 1500
/** The roof falls 1 in 4 from the plate at 2400, so 225 in front of the porch it is at 2343.75. */
const ROOFING_OVER_THE_TROUGH_MM = 2344
/** The eave line is 75 below the plate, and the trough is 100 deep. */
const TROUGH_FLOOR_MM = 2225
const CEILING_MM = 2700
const IN_THE_TROUGH = { x: GARDEN_X_MM, y: -2300 }
const PAST_THE_EAVE = { x: GARDEN_X_MM, y: -2500 }
const GUTTERS = { south: PORCH_GUTTER, east: PORCH_GUTTER, west: PORCH_GUTTER }

const graphOf = (...floors: Floor[]): SceneGraph => deriveSceneGraph(houseProject(...floors))
const guttered = (porch = frontPorch()) => withPorchGutters(porch, GUTTERS)

/** Each wall ends just under the roofs over it, and no line shows through the roofing. */
function expectWallsUnderTheRoofs(graph: SceneGraph): void {
  expect(meshesAboveTheRoof(graph)).toEqual([])
  expect(meshesWithAWrongTop(graph)).toEqual([])
  expect(linesDrawnAlongTheRoof(graph)).toEqual({})
}

describe('a garden wall under the eave of a porch roof', () => {
  it('ends under the roofing where the eave has no gutter', () => {
    const graph = graphOf(houseWithPorch(frontPorch()))

    expect(topOver(graph, 'garden', IN_THE_TROUGH)).toBe(ROOFING_OVER_THE_TROUGH_MM)
    expect(topOver(graph, 'garden', PAST_THE_EAVE)).toBe(CEILING_MM)
    expectWallsUnderTheRoofs(graph)
  })

  it('ends under the floor of the trough where the eave has a box gutter', () => {
    const graph = graphOf(houseWithPorch(guttered()))

    expect(topOver(graph, 'garden', IN_THE_TROUGH)).toBe(TROUGH_FLOOR_MM)
    expect(topOver(graph, 'garden', PAST_THE_EAVE)).toBe(CEILING_MM)
    expectWallsUnderTheRoofs(graph)
  })

  it('ends under both troughs where they meet at a corner of the porch', () => {
    const atTheCorner = [...houseWalls(), gardenWall(800)]

    const graph = graphOf(houseWithPorch(guttered(), { walls: atTheCorner }))

    expect(topOver(graph, 'garden', { x: 800, y: -2300 })).toBe(TROUGH_FLOOR_MM)
    expect(topOver(graph, 'garden', { x: 800, y: -1000 })).toBe(TROUGH_FLOOR_MM)
    expectWallsUnderTheRoofs(graph)
  })

  it('ends under the trough of a porch on the story above', () => {
    const upper = { id: 'upper', elevation: 300, walls: [], porches: [guttered()] }

    const graph = graphOf(
      houseFloor([], { walls: [...houseWalls(), gardenWall()] }),
      houseFloor([], upper),
    )

    expect(topOver(graph, 'garden', IN_THE_TROUGH)).toBe(TROUGH_FLOOR_MM + upper.elevation)
    expectWallsUnderTheRoofs(graph)
  })

  it('leaves the wall of the house at its full height, where the porch roof ends', () => {
    const graph = graphOf(houseWithPorch(guttered()))

    expect(wallNodeOf(graph, 'south').topCut).toBeUndefined()
    expect(Object.keys(cutWallTops(graph))).toEqual(['wall:garden'])
  })

  it('is cut anew when a command adds the gutter, and again when a command removes it', () => {
    const project = houseProject(houseWithPorch(frontPorch()))
    const derive = createSceneGraphDeriver()
    const dispatcher = projectDispatcher(project)
    const topAfter = (gutter: typeof PORCH_GUTTER | null): number => {
      dispatcher.dispatch(setPorchRoofGutters(HOUSE_FLOOR_ID, 'porch', { south: gutter }))
      const graph = derive(project)
      expect(graph.walls).toEqual(deriveSceneGraph(project).walls)
      return topOver(graph, 'garden', IN_THE_TROUGH)
    }

    derive(project)

    expect(topAfter(PORCH_GUTTER)).toBe(TROUGH_FLOOR_MM)
    expect(topAfter(null)).toBe(ROOFING_OVER_THE_TROUGH_MM)
  })
})

/** A window behind the porch, one at the end of its roof, one in the open, and a door on the deck. */
const FRONT_OPENINGS: Opening[] = [
  windowWith({ id: 'behind', position: 2600 }),
  windowWith({ id: 'at-the-end', position: 5100, width: 900 }),
  windowWith({ id: 'in-the-open', position: 6800 }),
  doorWith({ id: 'door', position: 3900 }),
]

describe('the doors and windows of a wall that the house roof cuts beside a porch roof', () => {
  const plates = [2700, 2500, 2300, 2150, 2050, 1900, 1500, 1000]
  const porchPlates = [900, 1500, 1800, 2100, 2400, 2700]
  const cases = plates.flatMap((house) => porchPlates.map((porch) => ({ house, porch })))

  it.each(cases)(
    'leave the wall just under the roofs with the house plate at $house and the porch plate at $porch',
    ({ house, porch }) => {
      const graph = graphOf(
        houseWithPorch(guttered(frontPorch({ plateHeight: porch })), {
          roofs: [houseRoof(house)],
          openings: FRONT_OPENINGS,
        }),
      )

      expect(graph.openings).toHaveLength(FRONT_OPENINGS.length)
      expectWallsUnderTheRoofs(graph)
    },
  )

  it('have the wall at full height over them only where the porch roof hides the house roof', () => {
    const graph = graphOf(
      houseWithPorch(guttered(), { roofs: [houseRoof(2300)], openings: FRONT_OPENINGS }),
    )

    expect(topOver(graph, 'south', { x: 2600, y: -50 })).toBe(CEILING_MM)
    // The house roof rises 1 in 2 from its plate on the outer face, 25 mm in front of this place.
    expect(topOver(graph, 'south', { x: 6800, y: -50 })).toBe(2313)
  })
})

describe('the wall that a porch roof ends against', () => {
  it('keeps its full height when the ends of the porch roof turn into gables', () => {
    const gabled = withStoredValues(frontPorch(), ['east', 'west'], { roofEdge: 'gable' })

    const graph = graphOf(houseWithPorch(withPorchGutters(gabled, { south: PORCH_GUTTER })))

    expect(wallNodeOf(graph, 'south').topCut).toBeUndefined()
    expect(topOver(graph, 'garden', IN_THE_TROUGH)).toBe(TROUGH_FLOOR_MM)
    expectWallsUnderTheRoofs(graph)
  })

  it('keeps its full height where the porch roof reaches its center line', () => {
    const graph = graphOf(houseWithPorch(guttered(frontPorch({ north: 0 }))))

    expect(wallNodeOf(graph, 'south').topCut).toBeUndefined()
    expectWallsUnderTheRoofs(graph)
  })
})

/**
 * A wing in front of the east half of the house, whose roof meets the south wall with its north
 * side, and a porch in the corner between the two.
 */
function houseWithAWing(north: RoofEdgeKind): Floor {
  const wingRoof = boxRoof('wing', { westMm: 5525, southMm: -3075, widthMm: 2550, depthMm: 3000 })
  const outline = wingRoof.outline.map((edge) =>
    edge.id === 'wing-north' ? { ...edge, kind: north } : edge,
  )
  const wingWalls = [
    houseWall('wing-west', { x: 5600, y: 0 }, { x: 5600, y: -3000 }),
    houseWall('wing-south', { x: 5600, y: -3000 }, { x: 8000, y: -3000 }),
    houseWall('wing-east', { x: 8000, y: -3000 }, { x: 8000, y: 0 }),
  ]
  return houseFloor([], {
    walls: [...houseWalls(), ...wingWalls, gardenWall()],
    roofs: [houseRoof(2700), { ...wingRoof, outline, plateHeight: 2300 }],
    porches: [guttered(porchToTheWing())],
  })
}

describe('the walls of a wing whose roof joins the house beside a porch in the corner', () => {
  it.each<RoofEdgeKind>(['abutting', 'eave', 'gable'])(
    'end just under the roofs when the side of the wing at the house is %s',
    (north) => {
      const graph = graphOf(houseWithAWing(north))

      expect(topOver(graph, 'garden', IN_THE_TROUGH)).toBe(TROUGH_FLOOR_MM)
      expectWallsUnderTheRoofs(graph)
    },
  )

  it('leave the house wall at its full height where the roof of the wing ends against it', () => {
    const graph = graphOf(houseWithAWing('abutting'))

    expect(topOver(graph, 'south', { x: 3000, y: 0 })).toBe(CEILING_MM)
    expect(topOver(graph, 'south', { x: 6800, y: 0 })).toBe(CEILING_MM)
  })
})

const MOVED_BY_MM = 400

/** Moves the south wall and the ends of the two walls that meet it, as a drag of the wall does. */
function moveSouthWall(project: Project, y: number): void {
  const dispatcher = projectDispatcher(project)
  dispatcher.dispatch(moveWallEndpoint(HOUSE_FLOOR_ID, 'south', 'start', { x: 0, y }))
  dispatcher.dispatch(moveWallEndpoint(HOUSE_FLOOR_ID, 'south', 'end', { x: 8000, y }))
  dispatcher.dispatch(moveWallEndpoint(HOUSE_FLOOR_ID, 'east', 'start', { x: 8000, y }))
  dispatcher.dispatch(moveWallEndpoint(HOUSE_FLOOR_ID, 'west', 'end', { x: 0, y }))
}

/** The graph of a deriver that saw the house before the south wall moved. */
function graphAfterTheMove(floor: Floor, y: number): SceneGraph {
  const project = houseProject(floor)
  const derive = createSceneGraphDeriver()
  derive(project)
  moveSouthWall(project, y)
  const graph = derive(project)
  expect(graph.walls).toEqual(deriveSceneGraph(project).walls)
  return graph
}

describe('the cut of a wall that moves', () => {
  const roofs = [houseRoof(2300)]

  it.each([
    { to: 'in under the house roof', y: MOVED_BY_MM },
    { to: 'out under the porch roof', y: -MOVED_BY_MM },
    { to: 'out past the eave of the house roof', y: -MOVED_BY_MM - 200 },
  ])('follows it $to, with a porch on it', ({ y }) => {
    const before = graphOf(houseWithPorch(guttered(), { roofs }))

    const after = graphAfterTheMove(houseWithPorch(guttered(), { roofs }), y)

    expect(wallNodeOf(after, 'south').topCut).not.toEqual(wallNodeOf(before, 'south').topCut)
    expectWallsUnderTheRoofs(after)
  })

  it.each([
    { to: 'in under the house roof', y: MOVED_BY_MM },
    { to: 'out under the eave', y: -MOVED_BY_MM / 2 },
  ])('follows it $to, with a skewed bay on it', ({ y }) => {
    const withBay = () => houseFloor([southBay({ depth: 700, endDepth: 500 })], { roofs })
    const before = graphOf(withBay())

    const after = graphAfterTheMove(withBay(), y)

    expect(wallNodeOf(after, 'south').topCut).not.toEqual(wallNodeOf(before, 'south').topCut)
    expectWallsUnderTheRoofs(after)
  })
})
