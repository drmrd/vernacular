import { describe, expect, it } from 'vitest'
import { createChimney } from '../model/factories'
import type { Chimney, Floor, Point } from '../model/types'
import { chimneyKind } from './chimney-kind'
import { nodesOf } from './nodes-of'
import {
  floorWithWalls,
  graphsOf,
  projectOf,
  rectangleWalls,
  roomAt,
} from './room-cut-test-support'
import type { SceneGraph } from './scene-graph'

const GROUND = 'floor-ground'
const UPPER = 'floor-upper'
const TOP = 'floor-top'
const ANNEX = 'floor-annex'
const UPPER_ELEVATION_MM = 3000
const TOP_ELEVATION_MM = 6000
const ROOM_SIZE_MM = 4000
const STACK_SIZE_MM = 610
const CENTER: Point = { x: ROOM_SIZE_MM / 2, y: ROOM_SIZE_MM / 2 }
const CLEAR_AREA_MM2 = 15_100_996
const AREA_WITH_STACK_MM2 = 14_728_896
const STACK_ENDING_BETWEEN_FLOORS_MM = -4500
const STACK_WITH_NO_HEIGHT_MM = -10_000

function floorOf(id: string, elevation: number): Floor {
  const walls = rectangleWalls(id, { x: 0, y: 0 }, { width: ROOM_SIZE_MM, depth: ROOM_SIZE_MM })
  return floorWithWalls(id, elevation, walls)
}

function stackWith(heightAboveRoof?: number): Chimney {
  return createChimney({
    id: 'stack',
    position: CENTER,
    width: STACK_SIZE_MM,
    depth: STACK_SIZE_MM,
    baseFloorId: GROUND,
    ...(heightAboveRoof === undefined ? {} : { heightAboveRoof }),
  })
}

function threeFloorHouse(stack: Chimney, extraFloors: readonly Floor[] = []) {
  return projectOf(
    [
      floorOf(GROUND, 0),
      floorOf(UPPER, UPPER_ELEVATION_MM),
      floorOf(TOP, TOP_ELEVATION_MM),
      ...extraFloors,
    ],
    [stack],
  )
}

function roomOn(graph: SceneGraph, floorId: string) {
  return roomAt(graph, floorId, { x: 500, y: 500 })
}

describe('a chimney stack that rises through three floors', () => {
  it.each(graphsOf(threeFloorHouse(stackWith())))(
    'cuts the same room on every floor the same way ($name)',
    ({ graph }) => {
      const [ground, upper, top] = [GROUND, UPPER, TOP].map((floorId) => roomOn(graph, floorId))

      expect(ground!.cut).toBeDefined()
      expect(upper!.cut).toStrictEqual(ground!.cut)
      expect(top!.cut).toStrictEqual(ground!.cut)
      expect([ground!.area, upper!.area, top!.area]).toEqual(Array(3).fill(AREA_WITH_STACK_MM2))
    },
  )

  it.each(graphsOf(threeFloorHouse(stackWith(), [floorOf(ANNEX, UPPER_ELEVATION_MM)])))(
    'leaves alone a later floor at the elevation of a floor that it already crosses ($name)',
    ({ graph }) => {
      const annex = roomOn(graph, ANNEX)

      expect(roomOn(graph, UPPER).cut).toBeDefined()
      expect('cut' in annex).toBe(false)
      expect(annex.area).toBe(CLEAR_AREA_MM2)
    },
  )
})

describe('a chimney stack that ends below the top floor', () => {
  it.each(graphsOf(threeFloorHouse(stackWith(STACK_ENDING_BETWEEN_FLOORS_MM))))(
    'cuts the floors it crosses and leaves the floor above its top alone ($name)',
    ({ graph }) => {
      const top = roomOn(graph, TOP)

      expect(roomOn(graph, GROUND).area).toBe(AREA_WITH_STACK_MM2)
      expect(roomOn(graph, UPPER).area).toBe(AREA_WITH_STACK_MM2)
      expect('cut' in top).toBe(false)
      expect(top.area).toBe(CLEAR_AREA_MM2)
    },
  )
})

describe('a chimney stack that has no height', () => {
  it.each(graphsOf(threeFloorHouse(stackWith(STACK_WITH_NO_HEIGHT_MM))))(
    'cuts no room on any floor ($name)',
    ({ graph }) => {
      const segments = nodesOf(graph, chimneyKind)

      expect(segments.length).toBeGreaterThan(0)
      expect(segments.every((segment) => segment.top <= segment.bottom)).toBe(true)
      for (const floorId of [GROUND, UPPER, TOP]) {
        const room = roomOn(graph, floorId)
        expect('cut' in room).toBe(false)
        expect(room.area).toBe(CLEAR_AREA_MM2)
      }
    },
  )
})
