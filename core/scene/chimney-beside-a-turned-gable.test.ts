import { describe, expect, it } from 'vitest'
import { rotatePoint } from '../geometry/point'
import {
  createChimney,
  createEmptyProject,
  createFloor,
  createWall,
  DEFAULT_WALL_THICKNESS_MM,
} from '../model/factories'
import type { Point, Project, Wall } from '../model/types'
import { GABLE_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { chimneyKind } from './chimney-kind'
import { nodesOf } from './nodes-of'
import { deriveSceneGraph } from './scene-graph'

const GROUND = 'floor-ground'
const ORIGIN: Point = { x: 0, y: 0 }
const STACK_SIZE_MM = 610
/** The west side of the stack touches the east gable end of the 10 m by 6 m roof. */
const STACK_CENTER: Point = { x: 10305, y: 3000 }
const INSET_MM = DEFAULT_WALL_THICKNESS_MM / 2
/** The centerlines of walls whose outer faces lie on the roof outline. */
const WALL_CORNERS: readonly Point[] = [
  { x: INSET_MM, y: INSET_MM },
  { x: 10000 - INSET_MM, y: INSET_MM },
  { x: 10000 - INSET_MM, y: 6000 - INSET_MM },
  { x: INSET_MM, y: 6000 - INSET_MM },
]
/** 914 mm above the roof where the west corners of the stack meet it, 305 mm off the ridge. */
const STACK_TOP_MM = 4962
const TOP_PRECISION_MM = 1
const DEGREES_PER_HALF_TURN = 180
const WHOLE_DEGREES = Array.from({ length: 360 }, (_, degrees) => degrees)

type Turn = (point: Point) => Point

function turnedWalls(turn: Turn): Wall[] {
  return WALL_CORNERS.map((corner, index) => {
    const next = WALL_CORNERS[(index + 1) % WALL_CORNERS.length] ?? corner
    return createWall(turn(corner), turn(next), { id: `wall-${index}` })
  })
}

function turnedGableRoof(turn: Turn) {
  const roof = sampleRoof(GABLE_KINDS, { rakeOverhang: 0 })
  return { ...roof, outline: roof.outline.map((edge) => ({ ...edge, start: turn(edge.start) })) }
}

/** The house, its roof, and the stack beside its gable end, all turned about the origin. */
function houseTurnedBy(degrees: number): Project {
  const radians = (degrees * Math.PI) / DEGREES_PER_HALF_TURN
  const turn: Turn = (point) => rotatePoint(point, ORIGIN, radians)
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const floor = createFloor('Ground', { id: GROUND, elevation: 0 })
  project.floors = [{ ...floor, walls: turnedWalls(turn), roofs: [turnedGableRoof(turn)] }]
  project.chimneys = [
    createChimney({
      id: 'stack',
      position: turn(STACK_CENTER),
      rotation: radians,
      width: STACK_SIZE_MM,
      depth: STACK_SIZE_MM,
      baseFloorId: GROUND,
    }),
  ]
  return project
}

/** Nothing when the stack ends above the roof, else what it does at this angle. */
function missOfTheRoofAt(degrees: number) {
  const segment = nodesOf(deriveSceneGraph(houseTurnedBy(degrees)), chimneyKind).at(-1)
  const { top = Number.NaN, roofOver = false } = segment ?? {}
  const followsTheRoof = roofOver && Math.abs(top - STACK_TOP_MM) <= TOP_PRECISION_MM
  return followsTheRoof ? [] : [{ degrees, top, roofOver }]
}

describe('a chimney that touches the gable end of a turned house', () => {
  it('ends above the roof at every whole degree the house is turned by', () => {
    expect(WHOLE_DEGREES.flatMap(missOfTheRoofAt)).toEqual([])
  })
})
