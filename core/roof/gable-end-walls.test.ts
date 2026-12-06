import { describe, expect, it } from 'vitest'
import { gableEndWalls, type GableEndWall } from './gable-end-walls'
import { roofBody } from './roof-body'
import {
  GABLE_KINDS,
  SAMPLE_PLATE_HEIGHT_MM,
  SHED_KINDS,
  sampleRoof,
  sampleRoofWithoutPlateHeight,
} from './roof-samples-test-support'
import type { Roof } from '../model/roof'

const FLOOR = { defaultCeilingHeight: 2438 }

type PieceSpec = [fromMm: number, toMm: number, topAtFrom: number, topAtTo: number]

function wallsOf(roof: Roof): GableEndWall[] {
  return gableEndWalls(roofBody(roof, FLOOR))
}

function wallOn(walls: readonly GableEndWall[], edgeId: string): GableEndWall {
  const wall = walls.find((candidate) => candidate.edgeId === edgeId)
  if (wall === undefined) throw new Error(`no gable-end wall on edge ${edgeId}`)
  return wall
}

function expectPieces(wall: GableEndWall, bottom: number, expected: readonly PieceSpec[]): void {
  expect(wall.pieces).toHaveLength(expected.length)
  for (const [index, [fromMm, toMm, topAtFrom, topAtTo]] of expected.entries()) {
    const piece = wall.pieces[index]
    expect(piece?.fromMm).toBeCloseTo(fromMm)
    expect(piece?.toMm).toBeCloseTo(toMm)
    expect(piece?.topAtFrom).toBeCloseTo(topAtFrom)
    expect(piece?.topAtTo).toBeCloseTo(topAtTo)
    expect(piece?.bottomAtFrom).toBeCloseTo(bottom)
    expect(piece?.bottomAtTo).toBeCloseTo(bottom)
  }
}

describe('gableEndWalls', () => {
  it('gives a gable roof one wall on each of its east and west edges', () => {
    const walls = wallsOf(sampleRoof(GABLE_KINDS))

    expect(walls.map((wall) => wall.edgeId)).toEqual(['east', 'west'])
    expect(walls.every((wall) => wall.roofId === 'roof-sample')).toBe(true)
  })

  it('rises a gable-end wall to the ridge in two pieces above the plate height', () => {
    const east = wallOn(wallsOf(sampleRoof(GABLE_KINDS)), 'east')

    expect(east.from).toEqual({ x: 10000, y: 0 })
    expect(east.to).toEqual({ x: 10000, y: 6000 })
    expectPieces(east, SAMPLE_PLATE_HEIGHT_MM, [
      [0, 3000, 2700, 4200],
      [3000, 6000, 4200, 2700],
    ])
  })

  it('gives a shed roof a wall on each of its three gable edges, each in one piece', () => {
    const walls = wallsOf(sampleRoof(SHED_KINDS))

    expect(walls.map((wall) => wall.edgeId)).toEqual(['east', 'north', 'west'])
    expectPieces(wallOn(walls, 'east'), SAMPLE_PLATE_HEIGHT_MM, [[0, 6000, 2700, 5700]])
    expectPieces(wallOn(walls, 'north'), SAMPLE_PLATE_HEIGHT_MM, [[0, 10000, 5700, 5700]])
    expectPieces(wallOn(walls, 'west'), SAMPLE_PLATE_HEIGHT_MM, [[0, 6000, 5700, 2700]])
  })

  it('gives a hip roof no wall', () => {
    expect(wallsOf(sampleRoof())).toEqual([])
  })

  it('gives an abutting edge no wall', () => {
    const walls = wallsOf(sampleRoof({ ...SHED_KINDS, north: 'abutting' }))

    expect(walls.map((wall) => wall.edgeId)).toEqual(['east', 'west'])
  })

  it('starts the walls of a roof with no stored plate height at the floor ceiling height', () => {
    const walls = wallsOf(sampleRoofWithoutPlateHeight(GABLE_KINDS))

    for (const wall of walls) {
      for (const piece of wall.pieces) {
        expect(piece.bottomAtFrom).toBeCloseTo(2438)
        expect(piece.bottomAtTo).toBeCloseTo(2438)
      }
    }
  })
})
