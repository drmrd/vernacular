import { describe, expect, it } from 'vitest'
import { projectWithPorches } from '../commands/handlers/porch-commands-test-support'
import { GROUND_FLOOR_ID } from '../commands/handlers/roof-commands-test-support'
import { createWall } from '../model/factories'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point, Project, Wall } from '../model/types'
import { createPorch } from './create-porch'
import { SAMPLE_SUPPORTS } from './porch-inside-corner-samples-test-support'
import { porchArmPlacement } from './porch-arm'
import { expectOutlineCorners } from './porch-placement-across-a-corner-test-support'
import { acceptedPorch } from './porch-rules'

const PORCH_ID = 'porch-front'
const WALL_THICKNESS_MM = 200
const HOUSE_WIDTH_MM = 3000
const HOUSE_DEPTH_MM = 6000

function corners(...pairs: [number, number][]): Point[] {
  return pairs.map(([x, y]) => ({ x, y }))
}

/** A house 3000 wide and 6000 deep, whose outer faces are x = 0, y = 0, x = 3000, and y = 6000. */
function narrowHouse(): Wall[] {
  const near = WALL_THICKNESS_MM / 2
  const run = (id: string, from: Point, to: Point): Wall =>
    createWall(from, to, { id, thickness: WALL_THICKNESS_MM })
  return [
    run('wall-south', { x: 0, y: near }, { x: HOUSE_WIDTH_MM, y: near }),
    run(
      'wall-east',
      { x: HOUSE_WIDTH_MM - near, y: 0 },
      { x: HOUSE_WIDTH_MM - near, y: HOUSE_DEPTH_MM },
    ),
    run(
      'wall-north',
      { x: HOUSE_WIDTH_MM, y: HOUSE_DEPTH_MM - near },
      { x: 0, y: HOUSE_DEPTH_MM - near },
    ),
    run('wall-west', { x: near, y: HOUSE_DEPTH_MM }, { x: near, y: 0 }),
  ]
}

/**
 * A porch 8000 long and 2000 deep along the south face, which runs on past the house corner at
 * x = 3000 by 5000. Its back edge is `north`, from (8000, 0) to (0, 0).
 */
function frontPorchPastTheCorner(): Porch {
  return createPorch({
    id: PORCH_ID,
    edges: [
      { id: 'south', start: { x: 0, y: -2000 } },
      { id: 'east', start: { x: 8000, y: -2000 } },
      { id: 'north', start: { x: 8000, y: 0 }, kind: 'attached' },
      { id: 'west', start: { x: 0, y: 0 } },
    ],
    deckDrop: 450,
    plateHeight: 2400,
    supports: SAMPLE_SUPPORTS,
    roof: { pitch: 0.25, overhang: 300 },
    steps: [{ id: 'steps-south', edgeId: 'south', position: 4000, width: 1200, treadDepth: 280 }],
  })
}

function projectWithTheHouse(porch: Porch): Project {
  const project = projectWithPorches({ ground: [porch] })
  const [floor] = project.floors
  if (floor === undefined) throw new Error('The project has a ground floor')
  floor.walls = narrowHouse()
  return project
}

function joined(project: Project, arm: readonly Point[]) {
  const placement = porchArmPlacement(project, { floorId: GROUND_FLOOR_ID, porchId: PORCH_ID }, arm)
  if (!('outline' in placement)) throw new Error(`Expected an outline, got ${placement.refusal}`)
  return placement
}

function cross(from: Point, corner: Point, to: Point): number {
  return (corner.x - from.x) * (to.y - corner.y) - (corner.y - from.y) * (to.x - corner.x)
}

function edgeStartingAt(outline: readonly PorchEdge[], x: number, y: number): PorchEdge {
  const found = outline.find((edge) => edge.start.x === x && edge.start.y === y)
  if (found === undefined) throw new Error(`No edge starts at ${x}, ${y}`)
  return found
}

describe('porchArmPlacement of an arm up the side of the house, at the corner the porch runs past', () => {
  // The arm is 2000 wide on the east face of the house, x in [3000, 5000], and 4000 long north of
  // the back of the porch, y in [0, 4000]. It shares the stretch of the back edge from x = 3000 to
  // 5000 with the porch. The union is a tee with eight corners, counterclockwise from the
  // south-west corner: the back edge from x = 8000 splits at x = 5000 and x = 3000.
  const arm = corners([3000, 0], [5000, 0], [5000, 4000], [3000, 4000])
  const expectedCorners = corners(
    [0, -2000],
    [8000, -2000],
    [8000, 0],
    [5000, 0],
    [5000, 4000],
    [3000, 4000],
    [3000, 0],
    [0, 0],
  )

  it.each([0, 1, 2, 3])('gives the tee, for an arm drawn from corner %i', (offset) => {
    const porch = frontPorchPastTheCorner()

    const { outline } = joined(projectWithTheHouse(porch), [
      ...arm.slice(offset),
      ...arm.slice(0, offset),
    ])

    expectOutlineCorners({ outline }, expectedCorners)
  })

  it('gives the tee for an arm that also reaches into the porch and is drawn clockwise', () => {
    const reaching = corners([3000, -1000], [5000, -1000], [5000, 4000], [3000, 4000]).reverse()

    const { outline } = joined(projectWithTheHouse(frontPorchPastTheCorner()), reaching)

    expectOutlineCorners({ outline }, expectedCorners)
  })

  it('leaves no corner on a straight line', () => {
    const { outline } = joined(projectWithTheHouse(frontPorchPastTheCorner()), arm)

    outline.forEach((edge, index) => {
      const before = (outline[(index + outline.length - 1) % outline.length] as PorchEdge).start
      const after = (outline[(index + 1) % outline.length] as PorchEdge).start
      expect(Math.abs(cross(before, edge.start, after)), `corner ${index}`).toBeGreaterThan(0)
    })
  })

  it('keeps the ids of the four edges of the porch, with the new ones distinct', () => {
    const { outline } = joined(projectWithTheHouse(frontPorchPastTheCorner()), arm)

    const ids = outline.map((edge) => edge.id)
    expect(ids).toEqual(expect.arrayContaining(['south', 'east', 'north', 'west']))
    expect(new Set(ids).size).toBe(expectedCorners.length)
    expect(ids.slice(0, 3)).toEqual(['south', 'east', 'north'])
  })

  it('marks the edge of the arm on the house face attached, and its side and end open', () => {
    const { outline } = joined(projectWithTheHouse(frontPorchPastTheCorner()), arm)

    expect(edgeStartingAt(outline, 3000, 4000).kind).toBe('attached')
    expect(edgeStartingAt(outline, 3000, 0).kind).toBe('attached')
    expect(edgeStartingAt(outline, 5000, 0).kind).toBe('open')
    expect(edgeStartingAt(outline, 5000, 4000).kind).toBe('open')
  })

  it('keeps the flight on the south edge', () => {
    const porch = frontPorchPastTheCorner()

    const { steps } = joined(projectWithTheHouse(porch), arm)

    expect(steps).toEqual(porch.steps)
  })

  it('gives an outline that the porch rules accept', () => {
    const porch = frontPorchPastTheCorner()

    const { outline, steps } = joined(projectWithTheHouse(porch), arm)

    expect(acceptedPorch({ ...porch, outline, steps })).toBeDefined()
  })
})
