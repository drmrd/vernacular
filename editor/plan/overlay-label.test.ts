import { describe, expect, it } from 'vitest'
import {
  linePath,
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  distance,
  formatLength,
  lengthFormatOptions,
} from '../../core'
import type {
  DimensionSceneNode,
  ElementSceneNode,
  OpeningSceneNode,
  Point,
  RoomSceneNode,
  WallSceneNode,
} from '../../core'
import { measureClause } from './overlay-label'
import { sceneNode } from '../../core/scene/scene-node-test-support'

const WALL_THICKNESS_MM = 114
const WALL_START: Point = { x: 0, y: 0 }
const WALL_END: Point = { x: 3000, y: 0 }
const ROOM_AREA_SQ_MM = 12_000_000
const OPENING_WIDTH_MM = 900
const OPENING_HEIGHT_MM = 2040
const SILL_HEIGHT_MM = 0
const DIMENSION_LENGTH_MM = 2500

function wall(start: Point, end: Point): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:w1',
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: WALL_THICKNESS_MM,
  })
}

function room(area: number, name?: string, holes?: Point[][]): RoomSceneNode {
  const polygon: Point[] = [{ x: 0, y: 0 }]
  return sceneNode<RoomSceneNode>({
    id: 'room:r1',
    kind: 'room',
    floorId: 'g',
    polygon,
    clearPolygon: polygon,
    area,
    ...(name !== undefined && { name }),
    ...(holes !== undefined && { holes }),
  })
}

const ONE_HOLE: Point[][] = [
  [
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 2, y: 2 },
  ],
]
const TWO_HOLES: Point[][] = [
  [
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 2, y: 2 },
  ],
  [
    { x: 3, y: 3 },
    { x: 4, y: 3 },
    { x: 4, y: 4 },
  ],
]

function opening(width: number): OpeningSceneNode {
  return sceneNode<OpeningSceneNode>({
    id: 'opening:o1',
    kind: 'opening',
    floorId: 'g',
    type: 'single-swing-door',
    center: { x: 0, y: 0 },
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width,
    height: OPENING_HEIGHT_MM,
    sillHeight: SILL_HEIGHT_MM,
    hostThickness: WALL_THICKNESS_MM,
    orientation: { hinge: 'start', facing: 'positive' },
  })
}

function dimension(length: number): DimensionSceneNode {
  return sceneNode<DimensionSceneNode>({
    id: 'dimension:d1',
    kind: 'dimension',
    floorId: 'g',
    start: { x: 0, y: 0 },
    end: { x: length, y: 0 },
    offset: 0,
    length,
  })
}

describe('measureClause', () => {
  it('reads a wall by its metric length', () => {
    expect(measureClause(wall(WALL_START, WALL_END), DEFAULT_METRIC_PREFERENCES)).toBe(', 3.00 m')
  })

  it('reads a room by its area in square meters, whether or not it has a name', () => {
    expect(measureClause(room(ROOM_AREA_SQ_MM, 'Kitchen'), DEFAULT_METRIC_PREFERENCES)).toBe(
      ', 12 m²',
    )
    expect(measureClause(room(ROOM_AREA_SQ_MM), DEFAULT_METRIC_PREFERENCES)).toBe(', 12 m²')
  })

  it('announces a single interior void after the area', () => {
    const node = room(ROOM_AREA_SQ_MM, undefined, ONE_HOLE)
    expect(measureClause(node, DEFAULT_METRIC_PREFERENCES)).toBe(', 12 m², with an interior void')
  })

  it('pluralizes the clause when a room has more than one interior void', () => {
    const node = room(ROOM_AREA_SQ_MM, undefined, TWO_HOLES)
    expect(measureClause(node, DEFAULT_METRIC_PREFERENCES)).toBe(', 12 m², with 2 interior voids')
  })

  it('reads an opening by its width', () => {
    expect(measureClause(opening(OPENING_WIDTH_MM), DEFAULT_METRIC_PREFERENCES)).toBe(
      ', 90.0 cm wide',
    )
  })

  it('reads a dimension by its metric length', () => {
    expect(measureClause(dimension(DIMENSION_LENGTH_MM), DEFAULT_METRIC_PREFERENCES)).toBe(
      ', 2.50 m',
    )
  })

  it('re-formats the wall measurement under imperial preferences', () => {
    const imperialLength = formatLength(
      distance(WALL_START, WALL_END),
      lengthFormatOptions(DEFAULT_IMPERIAL_PREFERENCES),
    )
    const clause = measureClause(wall(WALL_START, WALL_END), DEFAULT_IMPERIAL_PREFERENCES)
    expect(clause).toBe(`, ${imperialLength}`)
    expect(clause).not.toBe(measureClause(wall(WALL_START, WALL_END), DEFAULT_METRIC_PREFERENCES))
  })

  it('re-formats the dimension measurement under imperial preferences', () => {
    const imperialLength = formatLength(
      DIMENSION_LENGTH_MM,
      lengthFormatOptions(DEFAULT_IMPERIAL_PREFERENCES),
    )
    const clause = measureClause(dimension(DIMENSION_LENGTH_MM), DEFAULT_IMPERIAL_PREFERENCES)
    expect(clause).toBe(`, ${imperialLength}`)
  })

  it.each(['roof', 'chimney', 'porch', 'stair', 'furniture', 'underlay'])(
    'gives no clause for a %s, which has no measure to read',
    (kind) => {
      const node: ElementSceneNode = {
        id: `${kind}:x`,
        kind,
        element: { kind, id: 'x' },
        floorId: 'g',
      }
      expect(measureClause(node, DEFAULT_METRIC_PREFERENCES)).toBeNull()
    },
  )
})
