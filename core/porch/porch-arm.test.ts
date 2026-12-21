import { describe, expect, it } from 'vitest'
import { GROUND_FLOOR_ID } from '../commands/handlers/roof-commands-test-support'
import { setPorchOutlineAndSteps } from '../commands/handlers/porch-commands'
import {
  porchDispatcher,
  projectWithPorches,
} from '../commands/handlers/porch-commands-test-support'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point, Project } from '../model/types'
import { createPorch } from './create-porch'
import { SAMPLE_SUPPORTS, turnedAboutOrigin } from './porch-inside-corner-samples-test-support'
import { porchArmPlacement, type PorchArmPlacement } from './porch-arm'
import {
  expectOutlineCorners,
  houseWalls,
  turnedAboutTheOrigin,
  type House,
} from './porch-placement-across-a-corner-test-support'
import { acceptedPorch } from './porch-rules'

const PORCH_ID = 'porch-front'
const TURN_DEGREES = 30
const SKEW_DEGREES = 20
const FLIGHT_WIDTH_MM = 1200
const TREAD_DEPTH_MM = 280

function corners(...pairs: [number, number][]): Point[] {
  return pairs.map(([x, y]) => ({ x, y }))
}

function flight(id: string, edgeId: string, position: number) {
  return { id, edgeId, position, width: FLIGHT_WIDTH_MM, treadDepth: TREAD_DEPTH_MM }
}

/**
 * A porch 2000 deep on the south face (y = 0) of the example house, counterclockwise from its
 * south-west corner: south, east, north (attached), west. `gabled` gives the south side an eave and
 * both ends gables, a shed roof; otherwise every open edge is an eave of a hip roof.
 */
function frontPorch(
  span: readonly [number, number],
  gabled: boolean,
  flights: Porch['steps'],
): Porch {
  const [west, east] = span
  const end = gabled ? ('gable' as const) : undefined
  return createPorch({
    id: PORCH_ID,
    edges: [
      { id: 'south', start: { x: west, y: -2000 }, ...(gabled && { roofEdge: 'eave' as const }) },
      { id: 'east', start: { x: east, y: -2000 }, ...(end && { roofEdge: end }) },
      { id: 'north', start: { x: east, y: 0 }, kind: 'attached' },
      { id: 'west', start: { x: west, y: 0 }, ...(end && { roofEdge: end }) },
    ],
    deckDrop: 450,
    plateHeight: 2400,
    supports: SAMPLE_SUPPORTS,
    roof: { pitch: 0.25, overhang: 300 },
    steps: flights,
  })
}

function projectWithPorchOn(porch: Porch, house: House = {}): Project {
  const project = projectWithPorches({ ground: [porch] })
  const [floor] = project.floors
  if (floor === undefined) throw new Error('The project has a ground floor')
  floor.walls = houseWalls(house)
  return project
}

function joined(placement: PorchArmPlacement): { outline: PorchEdge[]; steps: Porch['steps'] } {
  if (!('outline' in placement)) throw new Error(`Expected an outline, got ${placement.refusal}`)
  return placement
}

function addArm(porch: Porch, arm: readonly Point[], house: House = {}): PorchArmPlacement {
  return porchArmPlacement(
    projectWithPorchOn(porch, house),
    { floorId: GROUND_FLOOR_ID, porchId: PORCH_ID },
    arm,
  )
}

function idsOf(outline: readonly PorchEdge[]): string[] {
  return outline.map((edge) => edge.id)
}

function kindsOf(outline: readonly PorchEdge[]): string[] {
  return outline.map((edge) => edge.kind)
}

describe('porchArmPlacement that makes an L', () => {
  const porch = frontPorch([1000, 9000], true, [flight('steps-south', 'south', 4000)])
  // The arm is 2000 wide and reaches 3000 south of the porch, flush with its east side:
  // x in [7000, 9000], y in [-5000, -1000]. It overlaps the porch in y in [-2000, -1000].
  const arm = corners([7000, -5000], [9000, -5000], [9000, -1000], [7000, -1000])
  // The union, counterclockwise from the south-west corner: the south side now ends at x = 7000,
  // the arm goes down 3000 and across 2000, and the east side is 5000 long.
  const expectedCorners = corners(
    [1000, -2000],
    [7000, -2000],
    [7000, -5000],
    [9000, -5000],
    [9000, 0],
    [1000, 0],
  )

  it('gives the union of the porch and the rectangle as the outline, with six corners', () => {
    const { outline } = joined(addArm(porch, arm))

    expectOutlineCorners({ outline }, expectedCorners)
  })

  it('keeps the ids and roof edge kinds of the edges that survive, and gives the others new ids', () => {
    const { outline } = joined(addArm(porch, arm))

    expect(idsOf(outline).slice(0, 1)).toEqual(['south'])
    expect(idsOf(outline).slice(3)).toEqual(['east', 'north', 'west'])
    expect(new Set(idsOf(outline)).size).toBe(6)
    expect(outline.map((edge) => edge.roofEdge)).toEqual([
      'eave',
      outline[1]?.roofEdge,
      outline[2]?.roofEdge,
      'gable',
      undefined,
      'gable',
    ])
  })

  it('marks only the edge on the wall face attached', () => {
    const { outline } = joined(addArm(porch, arm))

    expect(kindsOf(outline)).toEqual(['open', 'open', 'open', 'open', 'attached', 'open'])
  })

  it('keeps the flight on the surviving south edge in its place', () => {
    const { steps } = joined(addArm(porch, arm))

    expect(steps).toEqual(porch.steps)
  })

  it('gives an outline that the porch rules accept', () => {
    const { outline, steps } = joined(addArm(porch, arm))

    expect(acceptedPorch({ ...porch, outline, steps })).toBeDefined()
  })

  it.each([0, 1, 2, 3])(
    'gives the same corners for an arm drawn clockwise from corner %i',
    (offset) => {
      const clockwise = [...arm].reverse()

      const { outline } = joined(
        addArm(porch, [...clockwise.slice(offset), ...clockwise.slice(0, offset)]),
      )

      expectOutlineCorners({ outline }, expectedCorners)
    },
  )
})

describe('porchArmPlacement that makes an entry bay', () => {
  // A porch 8000 long and 2000 deep along the south face, from x = 0 to 8000, with two flights on
  // its south side: one at x = 1500 and one at x = 4000, which is under the bay.
  const porch = frontPorch([0, 8000], false, [
    flight('steps-west', 'south', 1500),
    flight('steps-under-the-bay', 'south', 4000),
  ])
  // The rectangle is 2000 wide and reaches 1500 south of the porch: x in [3000, 5000], y in
  // [-3500, -1000]. The union has 8 corners; the south side splits at x = 3000 and x = 5000.
  const arm = corners([3000, -3500], [5000, -3500], [5000, -1000], [3000, -1000])
  const expectedCorners = corners(
    [0, -2000],
    [3000, -2000],
    [3000, -3500],
    [5000, -3500],
    [5000, -2000],
    [8000, -2000],
    [8000, 0],
    [0, 0],
  )

  it.each([0, 1, 2, 3])(
    'gives the outline of the entry bay for an arm drawn from corner %i',
    (offset) => {
      const { outline } = joined(addArm(porch, [...arm.slice(offset), ...arm.slice(0, offset)]))

      expectOutlineCorners({ outline }, expectedCorners)
      expect(kindsOf(outline).filter((kind) => kind === 'attached')).toHaveLength(1)
    },
  )

  it('keeps the flight west of the bay and drops the flight under it', () => {
    const { steps } = joined(addArm(porch, arm))

    expect(steps).toEqual([porch.steps[0]])
  })

  it('gives the same bay on a porch and a house turned 30 degrees', () => {
    const turnedArm = turnedAboutTheOrigin(arm, TURN_DEGREES)
    const house = { turnedDegrees: TURN_DEGREES }

    const { outline } = joined(addArm(turnedAboutOrigin(porch, TURN_DEGREES), turnedArm, house))

    expectOutlineCorners({ outline }, turnedAboutTheOrigin(expectedCorners, TURN_DEGREES))
  })
})

describe('porchArmPlacement of a rectangle beside the porch', () => {
  const porch = frontPorch([1000, 9000], false, [])

  it('joins a rectangle that shares only a stretch of the east side', () => {
    // x in [9000, 11000], y in [-4000, -1000] meets the east side (x = 9000, y from -2000 to 0)
    // along y from -2000 to -1000 and covers no area of the porch.
    const arm = corners([9000, -4000], [11000, -4000], [11000, -1000], [9000, -1000])

    const { outline } = joined(addArm(porch, arm))

    expectOutlineCorners(
      { outline },
      corners(
        [1000, -2000],
        [9000, -2000],
        [9000, -4000],
        [11000, -4000],
        [11000, -1000],
        [9000, -1000],
        [9000, 0],
        [1000, 0],
      ),
    )
  })

  it('gives an arm that touches the porch at one corner only the refusal does-not-touch', () => {
    const atTheCorner = corners([9000, -4000], [11000, -4000], [11000, -2000], [9000, -2000])

    expect(addArm(porch, atTheCorner)).toEqual({ refusal: 'does-not-touch' })
  })

  it('gives a rectangle that does not touch the porch the refusal does-not-touch', () => {
    const apart = corners([12000, -4000], [14000, -4000], [14000, -2000], [12000, -2000])

    expect(addArm(porch, apart)).toEqual({ refusal: 'does-not-touch' })
  })
})

describe('porchArmPlacement of a rectangle that reaches into the house', () => {
  const porch = frontPorch([1000, 9000], false, [])
  // x in [9000, 11000], y in [-1000, 3000] shares part of the east side, reaches into the house in
  // x in [9000, 10000], y in [0, 3000], and is cut at the faces y = 0 and x = 10000. The part
  // beyond x = 10000 stays: x in [10000, 11000], y in [-1000, 3000].
  const arm = corners([9000, -1000], [11000, -1000], [11000, 3000], [9000, 3000])
  const expectedCorners = corners(
    [1000, -2000],
    [9000, -2000],
    [9000, -1000],
    [11000, -1000],
    [11000, 3000],
    [10000, 3000],
    [10000, 0],
    [1000, 0],
  )

  it.each([100, 200, 316])('cuts the arm at the faces of walls %i mm thick', (thickness) => {
    const { outline } = joined(addArm(porch, arm, { thickness }))

    expectOutlineCorners({ outline }, expectedCorners)
  })

  it('marks the edge of the arm on the east face attached beside the one on the south face', () => {
    const { outline } = joined(addArm(porch, arm))

    expect(kindsOf(outline)).toEqual([
      'open',
      'open',
      'open',
      'open',
      'open',
      'attached',
      'attached',
      'open',
    ])
  })

  it('cuts across a house of two rooms side by side without a sliver at the wall between them', () => {
    // The arm is x in [4000, 6000], y in [-5000, 2000]. Its part in the house, y in [0, 2000],
    // crosses the partition at x = 5000, and all of it is cut off.
    const across = corners([4000, -5000], [6000, -5000], [6000, 2000], [4000, 2000])

    const { outline } = joined(addArm(porch, across, { partition: true }))

    expectOutlineCorners(
      { outline },
      corners(
        [1000, -2000],
        [4000, -2000],
        [4000, -5000],
        [6000, -5000],
        [6000, -2000],
        [9000, -2000],
        [9000, 0],
        [1000, 0],
      ),
    )
  })
})

describe('porchArmPlacement refusals', () => {
  const porch = frontPorch([1000, 9000], false, [])

  it('names an arm narrower than a pier a rectangle where no porch fits', () => {
    // The arm is 200 wide and the piers are 300 wide.
    const narrow = corners([7000, -5000], [7200, -5000], [7200, -1000], [7000, -1000])

    expect(addArm(porch, narrow)).toEqual({ refusal: 'no-porch-fits' })
  })

  it('names an arm that is 20 degrees off the porch a rectangle where no porch fits', () => {
    const turnedAboutItsEnd = corners(
      [7000, -5000],
      [9000, -5000],
      [9000, -1000],
      [7000, -1000],
    ).map(({ x, y }) => ({ x: x - 8000, y: y + 1000 }))
    const arm = turnedAboutTheOrigin(turnedAboutItsEnd, SKEW_DEGREES).map(({ x, y }) => ({
      x: x + 8000,
      y: y - 1000,
    }))

    expect(addArm(porch, arm)).toEqual({ refusal: 'no-porch-fits' })
  })

  it('names a floor the project lacks', () => {
    const arm = corners([7000, -5000], [9000, -5000], [9000, -1000], [7000, -1000])

    expect(
      porchArmPlacement(
        projectWithPorchOn(porch),
        { floorId: 'no-such-floor', porchId: PORCH_ID },
        arm,
      ),
    ).toEqual({ refusal: 'no-floor' })
  })

  it('names a porch the floor lacks', () => {
    const arm = corners([7000, -5000], [9000, -5000], [9000, -1000], [7000, -1000])

    expect(
      porchArmPlacement(
        projectWithPorchOn(porch),
        { floorId: GROUND_FLOOR_ID, porchId: 'no-such-porch' },
        arm,
      ),
    ).toEqual({ refusal: 'no-porch' })
  })
})

describe('porchArmPlacement as one command', () => {
  const porch = frontPorch([0, 8000], false, [
    flight('steps-west', 'south', 1500),
    flight('steps-under-the-bay', 'south', 4000),
  ])
  const arm = corners([3000, -3500], [5000, -3500], [5000, -1000], [3000, -1000])

  it('sets the outline and the steps in one command, which one undo takes back', () => {
    const project = projectWithPorchOn(porch)
    const result = joined(
      porchArmPlacement(project, { floorId: GROUND_FLOOR_ID, porchId: PORCH_ID }, arm),
    )
    const dispatcher = porchDispatcher(project)

    dispatcher.dispatch(setPorchOutlineAndSteps(GROUND_FLOOR_ID, PORCH_ID, result))
    const [added] = project.floors[0]?.porches ?? []
    expect(added?.outline).toEqual(result.outline)
    expect(added?.steps).toEqual(result.steps)

    dispatcher.undo()
    expect(project.floors[0]?.porches).toEqual([porch])
  })
})
