import { describe, expect, it } from 'vitest'
import { createFloor, createWall } from '../model/factories'
import type { Roof } from '../model/roof'
import { outdoorFaceDrawList } from '../paint/outdoor-face-surfaces'
import type { Point, Wall } from '../model/types'
import { deriveRoofGeometry } from '../roof/roof-geometry'
import { GABLE_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { roofSceneNode } from './roof-scene-node'
import { wallUnderEdge } from './wall-under-edge'

const ROOF_ID = 'roof-sample'
const CEILING_HEIGHT_MM = 2700
const UPPER_FLOOR_ELEVATION_MM = 3000
const NORTH_MM = 6000
const EAST_X_MM = 10000
const EAST_FROM = { x: EAST_X_MM, y: 0 }
const EAST_TO = { x: EAST_X_MM, y: NORTH_MM }
const DEFAULT_THICKNESS_MM = 114
const THICK_MM = 230
const MEDIUM_MM = 150
const HALF_THICK_MM = 115
const SHORT_RUN_MM = 2000
const LONG_RUN_MM = 4000
const INSIDE_PARALLEL_MM = 500
const CROSSING_HALF_SPAN_MM = 1000
const MID_RUN_MM = 3000
const JUST_PAST_BOUND_MM = 116
const TOLERANCE_MM = 0.001

const roof = sampleRoof(GABLE_KINDS)

function floorWith(walls: Wall[], elevation = 0) {
  return createFloor('Ground', {
    id: 'f1',
    elevation,
    defaultCeilingHeight: CEILING_HEIGHT_MM,
    walls,
  })
}

function eastGableOf(walls: Wall[], elevation = 0, ofRoof: Roof = roof) {
  const gable = roofSceneNode(ofRoof, floorWith(walls, elevation)).gableWalls.find(
    (candidate) => candidate.edgeId === 'east',
  )
  if (gable === undefined) throw new Error('no gable wall on the east edge')
  return gable
}

function eastWall(thickness: number, x = EAST_X_MM, reversed = false): Wall {
  const [start, end] = [
    { x, y: 0 },
    { x, y: NORTH_MM },
  ]
  return createWall(reversed ? end : start, reversed ? start : end, {
    id: 'wall-east',
    thickness,
  })
}

describe('a roof node with gable ends', () => {
  it('has one gable wall for each gable-end wall of the derived geometry', () => {
    const expected = deriveRoofGeometry(roof, floorWith([])).gableEndWalls
    const node = roofSceneNode(roof, floorWith([]))

    expect(expected.length).toBeGreaterThan(0)
    expect(node.gableWalls).toHaveLength(expected.length)
    for (const [index, gable] of node.gableWalls.entries()) {
      expect(gable).toMatchObject({
        edgeId: expected[index]!.edgeId,
        from: expected[index]!.from,
        to: expected[index]!.to,
      })
      expect(gable.parts).toHaveLength(expected[index]!.pieces.length)
    }
  })

  it('gives the shape of a gable wall by its parts alone', () => {
    expect(eastGableOf([])).not.toHaveProperty('pieces')
  })

  it('gives a gable wall with no wall under it the default thickness, centered on the edge', () => {
    const gable = eastGableOf([])

    expect(gable.thickness).toBe(DEFAULT_THICKNESS_MM)
    expect(gable.centerOffset).toBe(0)
  })

  it('follows the gable surface with the story cladding alone with no wall under the edge', () => {
    const gable = eastGableOf([])

    expect(gable.outsideFallbacks).toEqual([{ kind: 'story-exterior', floorId: 'f1' }])
  })

  it('takes the thickness of a wall whose center line is the gable edge', () => {
    const gable = eastGableOf([eastWall(THICK_MM)])

    expect(gable.thickness).toBe(THICK_MM)
    expect(gable.centerOffset).toBe(0)
  })

  it('offsets the center line inward for a wall whose outer face is on the edge', () => {
    const gable = eastGableOf([eastWall(THICK_MM, EAST_X_MM - HALF_THICK_MM)])

    expect(gable.thickness).toBe(THICK_MM)
    expect(gable.centerOffset).toBe(HALF_THICK_MM)
  })

  it('names the outside and inside surfaces of a gable wall by roof, edge, and side', () => {
    const gable = eastGableOf([])

    expect(gable.outside).toEqual({
      kind: 'gable-wall',
      roofId: ROOF_ID,
      edgeId: 'east',
      side: 'outside',
    })
    expect(gable.inside).toEqual({
      kind: 'gable-wall',
      roofId: ROOF_ID,
      edgeId: 'east',
      side: 'inside',
    })
  })

  it.each([
    ['from its start', false, 'right'],
    ['from its other end', true, 'left'],
  ] as const)(
    'follows the gable surface with the outdoor face surfaces of a wall drawn %s',
    (_from, reversed, side) => {
      const gable = eastGableOf([eastWall(THICK_MM, EAST_X_MM, reversed)])

      expect(gable.outsideFallbacks).toEqual(outdoorFaceDrawList('wall-east', side, 'f1'))
    },
  )

  it('gives a gable roof stored clockwise the same gable wall as one stored counterclockwise', () => {
    const clockwise = sampleRoof(GABLE_KINDS, {
      outline: [
        { id: 'west', start: { x: 0, y: 0 }, kind: 'gable' },
        { id: 'north', start: { x: 0, y: NORTH_MM }, kind: 'eave' },
        { id: 'east', start: { x: EAST_X_MM, y: NORTH_MM }, kind: 'gable' },
        { id: 'south', start: { x: EAST_X_MM, y: 0 }, kind: 'eave' },
      ],
    })
    const walls = [eastWall(THICK_MM, EAST_X_MM - HALF_THICK_MM)]

    const found = eastGableOf(walls, 0, clockwise)

    const expected = eastGableOf(walls)
    expect(found.from).toEqual(expected.from)
    expect(found.to).toEqual(expected.to)
    expect(found.parts.length).toBeGreaterThan(0)
    expect(found.parts).toEqual(expected.parts)
    expect(found.centerOffset).toBe(HALF_THICK_MM)
    expect(found.outsideFallbacks).toEqual(expected.outsideFallbacks)
    expect(found.outsideFallbacks).toEqual(outdoorFaceDrawList('wall-east', 'right', 'f1'))
  })

  it('frames each face of the gable wall along its edge, to the right of its viewer', () => {
    const { frame, insideFrame } = eastGableOf([], UPPER_FLOOR_ELEVATION_MM)
    const origin = { x: EAST_X_MM, y: 0, height: -UPPER_FLOOR_ELEVATION_MM }
    const vAxis = { x: 0, y: 0, height: 1 }

    expect(frame).toEqual({ origin, uAxis: { x: 0, y: 1, height: 0 }, vAxis })
    expect(insideFrame).toEqual({ origin, uAxis: { x: 0, y: -1, height: 0 }, vAxis })
  })
})

const ANGLED_FROM: Point = { x: 1000, y: 2000 }
const ANGLED_TO: Point = { x: 4000, y: 6000 }
const ANGLED_UNIT: Point = { x: 0.6, y: 0.8 }
const ANGLED_LENGTH_MM = 5000

function onAngledEdge(id: string, fromAlong: number, toAlong: number): Wall {
  const at = (along: number): Point => ({
    x: ANGLED_FROM.x + ANGLED_UNIT.x * along,
    y: ANGLED_FROM.y + ANGLED_UNIT.y * along,
  })
  return createWall(at(fromAlong), at(toAlong), { id, thickness: MEDIUM_MM })
}

function eastRun(id: string, [fromY, toY]: [number, number], thickness: number): Wall {
  return createWall({ x: EAST_X_MM, y: fromY }, { x: EAST_X_MM, y: toY }, { id, thickness })
}

describe('the wall under a roof edge', () => {
  it('finds the wall whose center line is the edge', () => {
    expect(wallUnderEdge([eastWall(THICK_MM)], EAST_FROM, EAST_TO)).toEqual({
      wallId: 'wall-east',
      thickness: THICK_MM,
      centerOffset: 0,
      exteriorSide: 'right',
    })
  })

  it('names the other exterior side for the same wall drawn from its other end', () => {
    const found = wallUnderEdge([eastWall(THICK_MM, EAST_X_MM, true)], EAST_FROM, EAST_TO)

    expect(found?.exteriorSide).toBe('left')
  })

  it('prefers the wall sharing the most length over a shorter, thicker one', () => {
    const long = eastRun('wall-long', [NORTH_MM - LONG_RUN_MM, NORTH_MM], MEDIUM_MM)
    const shortThick = eastRun('wall-short-thick', [0, SHORT_RUN_MM], THICK_MM)

    const found = wallUnderEdge([long, shortThick], EAST_FROM, EAST_TO)

    expect(found).toMatchObject({ wallId: 'wall-long', thickness: MEDIUM_MM })
  })

  it('keeps the first of two walls that share the same length with the edge', () => {
    const first = eastRun('wall-first', [0, NORTH_MM], MEDIUM_MM)
    const second = eastRun('wall-second', [0, NORTH_MM], THICK_MM)

    const found = wallUnderEdge([first, second], EAST_FROM, EAST_TO)

    expect(found).toMatchObject({ wallId: 'wall-first' })
  })

  it('counts only the length a wall shares with an edge that does not start at the origin', () => {
    const inside = onAngledEdge('wall-inside', 0, LONG_RUN_MM)
    const pastTheEnd = onAngledEdge('wall-past-end', SHORT_RUN_MM, ANGLED_LENGTH_MM + LONG_RUN_MM)

    const found = wallUnderEdge([inside, pastTheEnd], ANGLED_FROM, ANGLED_TO)

    expect(found).toMatchObject({ wallId: 'wall-inside', centerOffset: 0 })
  })

  it('counts only the length a wall shares when it stops short of the edge start', () => {
    const middle = onAngledEdge('wall-middle', SHORT_RUN_MM / 2, MID_RUN_MM)
    const fromStart = onAngledEdge('wall-from-start', 0, MID_RUN_MM)

    const found = wallUnderEdge([middle, fromStart], ANGLED_FROM, ANGLED_TO)

    expect(found).toMatchObject({ wallId: 'wall-from-start' })
  })

  it('finds a wall that reaches the edge line from inside by half its thickness', () => {
    const found = wallUnderEdge([eastWall(THICK_MM, EAST_X_MM - HALF_THICK_MM)], EAST_FROM, EAST_TO)

    expect(found).toMatchObject({ wallId: 'wall-east', centerOffset: HALF_THICK_MM })
  })

  it('finds a wall that reaches the edge line from outside by half its thickness', () => {
    const found = wallUnderEdge([eastWall(THICK_MM, EAST_X_MM + HALF_THICK_MM)], EAST_FROM, EAST_TO)

    expect(found).toMatchObject({ wallId: 'wall-east', centerOffset: -HALF_THICK_MM })
  })

  it.each([
    ['inside', EAST_X_MM - HALF_THICK_MM - TOLERANCE_MM],
    ['outside', EAST_X_MM + HALF_THICK_MM + TOLERANCE_MM],
  ])('finds a wall reaching the edge line %s within the length tolerance', (_side, x) => {
    expect(wallUnderEdge([eastWall(THICK_MM, x)], EAST_FROM, EAST_TO)).toBeDefined()
  })

  it.each([
    ['parallel to the edge but inside it', eastWall(THICK_MM, EAST_X_MM - INSIDE_PARALLEL_MM)],
    [
      'whose body stops just short of the edge line inside',
      eastWall(THICK_MM, EAST_X_MM - JUST_PAST_BOUND_MM),
    ],
    [
      'whose body stops just short of the edge line outside',
      eastWall(THICK_MM, EAST_X_MM + JUST_PAST_BOUND_MM),
    ],
    [
      'crossing the edge at a right angle',
      createWall(
        { x: EAST_X_MM - CROSSING_HALF_SPAN_MM, y: MID_RUN_MM },
        { x: EAST_X_MM + CROSSING_HALF_SPAN_MM, y: MID_RUN_MM },
        { id: 'wall-across', thickness: THICK_MM },
      ),
    ],
    [
      'running a few degrees off the edge along its whole length',
      createWall(
        { x: EAST_X_MM, y: CROSSING_HALF_SPAN_MM },
        { x: EAST_X_MM + INSIDE_PARALLEL_MM / 10, y: NORTH_MM - CROSSING_HALF_SPAN_MM },
        { id: 'wall-skew', thickness: THICK_MM },
      ),
    ],
    [
      'in line with the edge but stopping before it starts',
      eastRun('wall-before', [-SHORT_RUN_MM, -CROSSING_HALF_SPAN_MM], THICK_MM),
    ],
    [
      'in line with the edge but only touching its start',
      eastRun('wall-touching', [-SHORT_RUN_MM, 0], THICK_MM),
    ],
    [
      'in line with the edge and sharing only the length tolerance with it',
      eastRun('wall-tolerance', [-SHORT_RUN_MM, TOLERANCE_MM], THICK_MM),
    ],
  ])('does not find a wall %s', (_name, wall) => {
    expect(wallUnderEdge([wall], EAST_FROM, EAST_TO)).toBeUndefined()
  })
})
