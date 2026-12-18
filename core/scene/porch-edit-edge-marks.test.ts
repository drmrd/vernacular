import { describe, expect, it } from 'vitest'
import { translateElements } from '../commands/handlers/element-commands'
import { elementDispatcher } from '../commands/handlers/element-commands-test-support'
import { floorWith, projectWith } from '../elements/edit-test-support'
import { createWall } from '../model/factories'
import type { Porch, PorchEdge, PorchEdgeKind } from '../model/porch'
import type { Floor, Point, Project, Wall } from '../model/types'
import { withAttachedEdges } from '../porch/porch-attachment'
import { acceptedPorch } from '../porch/porch-rules'
import { samplePorch, SAMPLE_PORCH_LENGTH_MM } from '../porch/porch-samples-test-support'
import { porchEdit } from './porch-edit'

const WALL_THICKNESS_MM = 230
const HALF_WALL_THICKNESS_MM = WALL_THICKNESS_MM / 2
const PORCH_DEPTH_MM = 2400
const WALL_REACH_MM = 9000

function wall(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id, thickness: WALL_THICKNESS_MM })
}

/** A wall along the whole width of the plan whose south face lies on y = 2400. */
const HOUSE_WALL = wall(
  'house',
  { x: -WALL_REACH_MM, y: PORCH_DEPTH_MM + HALF_WALL_THICKNESS_MM },
  { x: WALL_REACH_MM, y: PORCH_DEPTH_MM + HALF_WALL_THICKNESS_MM },
)

function withKinds(porch: Porch, kinds: Record<string, PorchEdgeKind>): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) => ({ ...edge, kind: kinds[edge.id] ?? edge.kind })),
  }
}

const ALL_OPEN = { south: 'open', east: 'open', north: 'open', west: 'open' } as const

/** The sample porch, its edges all open, with its north edge `northY` millimeters up the plan. */
function openPorchWithNorthAt(northY: number): Porch {
  return shifted(withKinds(samplePorch(), ALL_OPEN), { x: 0, y: northY - PORCH_DEPTH_MM })
}

function shifted(porch: Porch, by: Point): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x + by.x, y: edge.start.y + by.y },
    })),
  }
}

function floorOf(porch: Porch, walls: Wall[]): Floor {
  return floorWith('ground', { porches: [porch], walls })
}

function translate(project: Project, ids: string[], delta: Point): Project {
  const result = porchEdit.translate?.(project, ids, delta)
  if (result === undefined) throw new Error('porchEdit has no translate')
  return result
}

function movedPorch(porch: Porch, walls: Wall[], delta: Point): Porch {
  const moved = translate(projectWith([floorOf(porch, walls)]), [porch.id], delta).floors[0]
    ?.porches?.[0]
  if (moved === undefined) throw new Error('the porch is gone after the move')
  return moved
}

function kindsById(edges: readonly PorchEdge[]): Record<string, PorchEdgeKind> {
  return Object.fromEntries(edges.map((edge) => [edge.id, edge.kind]))
}

describe('the edge kinds of a porch that moves as an element', () => {
  it('keeps the north edge attached and the others open for a porch moved along its wall', () => {
    const attachedToAnOldSideWall = withKinds(samplePorch(), { east: 'attached' })

    const moved = movedPorch(attachedToAnOldSideWall, [HOUSE_WALL], { x: 500, y: 0 })

    expect(kindsById(moved.outline)).toEqual({
      south: 'open',
      east: 'open',
      north: 'attached',
      west: 'open',
    })
  })

  it('marks every edge open for a porch moved away from every wall', () => {
    const moved = movedPorch(samplePorch(), [HOUSE_WALL], { x: 0, y: -3000 })

    expect(kindsById(moved.outline)).toEqual(ALL_OPEN)
  })

  it('marks an edge attached when the move brings it onto a wall face', () => {
    const farFromTheWall = openPorchWithNorthAt(PORCH_DEPTH_MM - 1000)

    const moved = movedPorch(farFromTheWall, [HOUSE_WALL], { x: 0, y: 1000 })

    expect(kindsById(moved.outline)).toEqual({ ...ALL_OPEN, north: 'attached' })
  })

  it('keeps an edge that holds a flight open on a wall face, and keeps the flight', () => {
    const base = openPorchWithNorthAt(PORCH_DEPTH_MM - 1000)
    const [flight] = base.steps
    if (flight === undefined) throw new Error('the sample porch has a flight')
    const flightOnNorth = { ...base, steps: [{ ...flight, edgeId: 'north' }] }

    const eastWall = wall(
      'east-wall',
      { x: SAMPLE_PORCH_LENGTH_MM + HALF_WALL_THICKNESS_MM, y: -WALL_REACH_MM },
      { x: SAMPLE_PORCH_LENGTH_MM + HALF_WALL_THICKNESS_MM, y: WALL_REACH_MM },
    )

    const moved = movedPorch(flightOnNorth, [HOUSE_WALL, eastWall], { x: 0, y: 1000 })

    expect(kindsById(moved.outline)).toEqual({ ...ALL_OPEN, east: 'attached' })
    expect(moved.steps).toEqual(flightOnNorth.steps)
  })

  it('gives the kinds that withAttachedEdges gives for the moved corners, except on an edge that holds a flight', () => {
    const southWall = wall(
      'south-wall',
      { x: -WALL_REACH_MM, y: -HALF_WALL_THICKNESS_MM },
      { x: WALL_REACH_MM, y: -HALF_WALL_THICKNESS_MM },
    )
    const eastWall = wall(
      'east-wall',
      { x: SAMPLE_PORCH_LENGTH_MM + 500 + HALF_WALL_THICKNESS_MM, y: -WALL_REACH_MM },
      { x: SAMPLE_PORCH_LENGTH_MM + 500 + HALF_WALL_THICKNESS_MM, y: WALL_REACH_MM },
    )
    const walls = [HOUSE_WALL, southWall, eastWall]
    const original = samplePorch()
    const flightEdgeIds = new Set(original.steps.map((flight) => flight.edgeId))

    const moved = movedPorch(original, walls, { x: 500, y: 0 })

    const marked = withAttachedEdges(moved.outline, walls)
    expect(kindsById(moved.outline)).toEqual(
      kindsById(
        marked.map((edge) => (flightEdgeIds.has(edge.id) ? { ...edge, kind: 'open' } : edge)),
      ),
    )
    expect(kindsById(moved.outline)).toEqual({
      south: 'open',
      east: 'attached',
      north: 'attached',
      west: 'open',
    })
  })
})

describe('the edge kinds of a moved porch and the rules and floors around it', () => {
  it('gives a porch that the porch rules accept after each of these moves', () => {
    const moves: { porch: Porch; walls: Wall[]; delta: Point; kinds: Record<string, string> }[] = [
      {
        porch: withKinds(samplePorch(), { east: 'attached' }),
        walls: [HOUSE_WALL],
        delta: { x: 500, y: 0 },
        kinds: { south: 'open', east: 'open', north: 'attached', west: 'open' },
      },
      {
        porch: samplePorch(),
        walls: [HOUSE_WALL],
        delta: { x: 0, y: -3000 },
        kinds: ALL_OPEN,
      },
      {
        porch: openPorchWithNorthAt(PORCH_DEPTH_MM - 1000),
        walls: [HOUSE_WALL],
        delta: { x: 0, y: 1000 },
        kinds: { ...ALL_OPEN, north: 'attached' },
      },
    ]

    for (const { porch, walls, delta, kinds } of moves) {
      const moved = movedPorch(porch, walls, delta)

      expect(acceptedPorch(moved)).toEqual(moved)
      expect(kindsById(moved.outline)).toEqual(kinds)
    }
  })

  it('keeps the kinds the porch had when every edge would be attached', () => {
    const original = shifted(samplePorch({ steps: [] }), { x: -1000, y: 0 })
    const pocket = [
      HOUSE_WALL,
      wall(
        'south-wall',
        { x: -WALL_REACH_MM, y: -HALF_WALL_THICKNESS_MM },
        { x: WALL_REACH_MM, y: -HALF_WALL_THICKNESS_MM },
      ),
      wall(
        'west-wall',
        { x: -HALF_WALL_THICKNESS_MM, y: -WALL_REACH_MM },
        { x: -HALF_WALL_THICKNESS_MM, y: WALL_REACH_MM },
      ),
      wall(
        'east-wall',
        { x: SAMPLE_PORCH_LENGTH_MM + HALF_WALL_THICKNESS_MM, y: -WALL_REACH_MM },
        { x: SAMPLE_PORCH_LENGTH_MM + HALF_WALL_THICKNESS_MM, y: WALL_REACH_MM },
      ),
    ]

    const moved = movedPorch(original, pocket, { x: 1000, y: 0 })

    expect(kindsById(moved.outline)).toEqual(kindsById(original.outline))
  })

  it('marks the edges from the walls of the floor that stores the porch and from no other floor', () => {
    const onGround = samplePorch({ id: 'ground-porch' })
    const onUpper = samplePorch({ id: 'upper-porch' })
    const project = projectWith([
      floorWith('ground', { porches: [onGround] }),
      floorWith('upper', { porches: [onUpper], walls: [HOUSE_WALL] }),
    ])

    const result = translate(project, ['ground-porch', 'upper-porch'], { x: 500, y: 0 })

    const [ground, upper] = result.floors
    expect(kindsById(ground?.porches?.[0]?.outline ?? [])).toEqual(ALL_OPEN)
    expect(kindsById(upper?.porches?.[0]?.outline ?? [])).toEqual({
      south: 'open',
      east: 'open',
      north: 'attached',
      west: 'open',
    })
  })

  it('keeps the attached edge of a porch that moves together with its wall in one command', () => {
    const porch = samplePorch()
    const project = projectWith([floorOf(porch, [HOUSE_WALL])])

    elementDispatcher(project).dispatch(
      translateElements(
        [
          { kind: 'wall', id: HOUSE_WALL.id },
          { kind: 'porch', id: porch.id },
        ],
        { x: 0, y: 1000 },
      ),
    )

    const stored = project.floors[0]?.porches?.[0]
    expect(kindsById(stored?.outline ?? [])).toEqual({
      south: 'open',
      east: 'open',
      north: 'attached',
      west: 'open',
    })
  })
})
