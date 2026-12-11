import { describe, expect, it } from 'vitest'
import { createFloor, createWall } from '../model/factories'
import type { Wall } from '../model/types'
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

const roof = sampleRoof(GABLE_KINDS)

function floorWith(walls: Wall[], elevation = 0) {
  return createFloor('Ground', {
    id: 'f1',
    elevation,
    defaultCeilingHeight: CEILING_HEIGHT_MM,
    walls,
  })
}

function eastGableOf(walls: Wall[], elevation = 0) {
  const gable = roofSceneNode(roof, floorWith(walls, elevation)).gableWalls.find(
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
        pieces: expected[index]!.pieces,
      })
    }
  })

  it('gives a gable wall with no wall under it the default thickness, centered on the edge', () => {
    const gable = eastGableOf([])

    expect(gable.thickness).toBe(DEFAULT_THICKNESS_MM)
    expect(gable.centerOffset).toBe(0)
    expect(gable).not.toHaveProperty('outsideFallback')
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

  it('falls back to the right face of a wall drawn along the edge from its start', () => {
    const gable = eastGableOf([eastWall(THICK_MM)])

    expect(gable.outsideFallback).toEqual({ kind: 'wall-face', wallId: 'wall-east', side: 'right' })
  })

  it('falls back to the left face of the same wall drawn from its other end', () => {
    const gable = eastGableOf([eastWall(THICK_MM, EAST_X_MM, true)])

    expect(gable.outsideFallback).toEqual({ kind: 'wall-face', wallId: 'wall-east', side: 'left' })
  })

  it('frames the gable wall along its edge with the second axis as world height', () => {
    const { frame } = eastGableOf([], UPPER_FLOOR_ELEVATION_MM)

    expect(frame).toEqual({
      origin: { x: EAST_X_MM, y: 0, height: -UPPER_FLOOR_ELEVATION_MM },
      uAxis: { x: 0, y: 1, height: 0 },
      vAxis: { x: 0, y: 0, height: 1 },
    })
  })
})

describe('wallUnderEdge', () => {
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

  it('prefers the longer, thicker of two walls in line under the edge', () => {
    const short = createWall(
      EAST_FROM,
      { x: EAST_X_MM, y: SHORT_RUN_MM },
      {
        id: 'wall-short',
        thickness: MEDIUM_MM,
      },
    )
    const long = createWall({ x: EAST_X_MM, y: SHORT_RUN_MM }, EAST_TO, {
      id: 'wall-long',
      thickness: THICK_MM,
    })
    expect(long.end.y - long.start.y).toBe(LONG_RUN_MM)

    const found = wallUnderEdge([short, long], EAST_FROM, EAST_TO)

    expect(found).toMatchObject({ wallId: 'wall-long', thickness: THICK_MM })
  })

  it.each([
    ['parallel to the edge but inside it', eastWall(THICK_MM, EAST_X_MM - INSIDE_PARALLEL_MM)],
    [
      'crossing the edge at a right angle',
      createWall(
        { x: EAST_X_MM - CROSSING_HALF_SPAN_MM, y: MID_RUN_MM },
        { x: EAST_X_MM + CROSSING_HALF_SPAN_MM, y: MID_RUN_MM },
        { id: 'wall-across', thickness: THICK_MM },
      ),
    ],
    [
      'in line with the edge but stopping before it starts',
      createWall(
        { x: EAST_X_MM, y: -SHORT_RUN_MM },
        { x: EAST_X_MM, y: -CROSSING_HALF_SPAN_MM },
        { id: 'wall-before', thickness: THICK_MM },
      ),
    ],
  ])('does not find a wall %s', (_name, wall) => {
    expect(wallUnderEdge([wall], EAST_FROM, EAST_TO)).toBeUndefined()
  })
})
