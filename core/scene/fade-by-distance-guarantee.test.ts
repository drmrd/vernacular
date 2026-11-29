import { describe, expect, it } from 'vitest'

import { pathEnd, pathStart } from '../geometry/wall-path'
import { createFloor, createWall } from '../model/factories'
import type { Point } from '../model/types'
import { cameraFitDistance, frameSceneCamera, type CameraViewport } from './camera-framing'
import { cameraPresetPose, type CameraPreset } from './camera-presets'
import { exteriorWalls, type ExteriorWall } from './exterior-walls'
import { distanceToRunRectangle, fadeAmount, type RunRectangle } from './fade-by-distance'
import { planToWorld } from './plan-to-world'
import type { WallSceneNode } from './scene-graph'
import type { Bounds3, Vector3 } from './vector3'
import { wallHeight } from './wall-height'
import { nodesOf } from './wall-runs-test-fixtures'

/** The live camera's field of view: `DEFAULT_FOV_DEGREES` in bridge/react/fit-camera.ts. */
const LIVE_FOV_DEGREES = 75
const ASPECTS = [0.5, 0.75, 1, 1.6, 2.5]
const PRESETS: readonly CameraPreset[] = ['top', 'north', 'south', 'east', 'west']
const FRONT_AZIMUTHS_DEGREES = [0, 90, 180, 270]
const ENTRY_TURNS_DEGREES = [-30, 30]
const ENTRY_PITCH_DEGREES = 20
const DEGREES_PER_HALF_TURN = 180
const LEAST_CLEARANCE_DIAGONALS = 0.4
/** 5 house shapes, each in 5 pane shapes, each from 14 poses: 5 presets, the corner, 8 entries. */
const FIT_VIEW_COUNT = 350

interface HouseShape {
  readonly name: string
  readonly walls: readonly (readonly [Point, Point])[]
  readonly roomCount: number
  readonly exteriorRunCount: number
}

const at = (x: number, y: number): Point => ({ x, y })

/** Walls joining each corner to the next, closing back on the first. */
const loop = (...corners: Point[]): [Point, Point][] =>
  corners.map((corner, index) => [corner, corners[(index + 1) % corners.length] as Point])

const rectangle = (width: number, depth: number): [Point, Point][] =>
  loop(at(0, 0), at(width, 0), at(width, depth), at(0, depth))

const HOUSES: readonly HouseShape[] = [
  { name: 'single room', walls: rectangle(4000, 3000), roomCount: 1, exteriorRunCount: 4 },
  { name: 'large house', walls: rectangle(12000, 9000), roomCount: 1, exteriorRunCount: 4 },
  {
    name: 'ell of two rooms',
    walls: [
      ...loop(
        at(0, 0),
        at(6000, 0),
        at(6000, 4000),
        at(3000, 4000),
        at(3000, 7000),
        at(0, 7000),
        at(0, 4000),
      ),
      [at(0, 4000), at(3000, 4000)],
    ],
    roomCount: 2,
    exteriorRunCount: 7,
  },
  { name: 'long thin room', walls: rectangle(20000, 3000), roomCount: 1, exteriorRunCount: 4 },
  {
    name: 'room with an angled wall',
    walls: loop(at(0, 0), at(5000, 0), at(5000, 2500), at(3500, 4000), at(0, 4000)),
    roomCount: 1,
    exteriorRunCount: 5,
  },
]

interface BuiltHouse {
  readonly walls: readonly WallSceneNode[]
  readonly runs: readonly ExteriorWall[]
  readonly framedBox: Bounds3
}

/** The box the camera frames: the outer wall faces on the plan, floor to wall top. */
function framedBoxOf(walls: readonly WallSceneNode[]): Bounds3 {
  const corners = walls.flatMap((wall) =>
    [pathStart(wall.path), pathEnd(wall.path)].flatMap((end) => {
      const half = wall.thickness / 2
      return [
        planToWorld({ x: end.x - half, y: end.y - half }, 0),
        planToWorld({ x: end.x + half, y: end.y + half }, wallHeight(wall)),
      ]
    }),
  )
  const extreme = (pick: (...values: number[]) => number): Vector3 => ({
    x: pick(...corners.map((corner) => corner.x)),
    y: pick(...corners.map((corner) => corner.y)),
    z: pick(...corners.map((corner) => corner.z)),
  })
  return { min: extreme(Math.min), max: extreme(Math.max) }
}

function build(house: HouseShape): BuiltHouse {
  const walls = house.walls.map(([start, end], index) =>
    createWall(start, end, { id: `w${index}` }),
  )
  const nodes = nodesOf(createFloor('Ground', { id: 'g', walls }))
  const runs = exteriorWalls(nodes.walls, nodes.rooms)
  expect(nodes.rooms, house.name).toHaveLength(house.roomCount)
  expect(runs, house.name).toHaveLength(house.exteriorRunCount)
  return { walls: nodes.walls, runs, framedBox: framedBoxOf(nodes.walls) }
}

function runRectangle(run: ExteriorWall, walls: readonly WallSceneNode[]): RunRectangle {
  const wall = walls.find((candidate) => candidate.id === run.wallId)
  if (wall === undefined) throw new Error(`no wall ${run.wallId}`)
  const from = planToWorld(run.line.from, 0)
  const to = planToWorld(run.line.to, 0)
  return {
    line: { from: { x: from.x, z: from.z }, to: { x: to.x, z: to.z } },
    yMin: 0,
    yMax: wallHeight(wall),
  }
}

const radians = (degrees: number): number => (degrees * Math.PI) / DEGREES_PER_HALF_TURN

const viewportOf = (aspect: number): CameraViewport => ({
  aspect,
  fovRadians: radians(LIVE_FOV_DEGREES),
})

const centerOf = ({ min, max }: Bounds3): Vector3 => ({
  x: (min.x + max.x) / 2,
  y: (min.y + max.y) / 2,
  z: (min.z + max.z) / 2,
})

const diagonalOf = ({ min, max }: Bounds3): number =>
  Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z)

interface NamedPosition {
  readonly pose: string
  readonly position: Vector3
}

/** A view from the fit distance, turned off a front normal and looking down onto the center. */
function entryPositions(box: Bounds3, viewport: CameraViewport): NamedPosition[] {
  const center = centerOf(box)
  const distance = cameraFitDistance(diagonalOf(box), viewport)
  const pitch = radians(ENTRY_PITCH_DEGREES)
  return FRONT_AZIMUTHS_DEGREES.flatMap((front) =>
    ENTRY_TURNS_DEGREES.map((turn) => {
      const azimuth = radians(front + turn)
      return {
        pose: `entry ${front}${turn < 0 ? '' : '+'}${turn}`,
        position: {
          x: center.x + distance * Math.cos(pitch) * Math.sin(azimuth),
          y: center.y + distance * Math.sin(pitch),
          z: center.z + distance * Math.cos(pitch) * Math.cos(azimuth),
        },
      }
    }),
  )
}

function fitPositions(box: Bounds3, viewport: CameraViewport): NamedPosition[] {
  return [
    ...PRESETS.map((preset) => ({
      pose: preset,
      position: cameraPresetPose(preset, box, viewport).position,
    })),
    { pose: 'corner', position: frameSceneCamera(box, viewport).position },
    ...entryPositions(box, viewport),
  ]
}

/** Every house seen from every fit pose in every pane shape. */
function fitViews() {
  return HOUSES.flatMap((shape) => {
    const house = build(shape)
    return ASPECTS.flatMap((aspect) =>
      fitPositions(house.framedBox, viewportOf(aspect)).map(({ pose, position }) => ({
        label: `${shape.name}, aspect ${aspect}, ${pose}`,
        house,
        position,
      })),
    )
  })
}

function distanceToBox(point: Vector3, { min, max }: Bounds3): number {
  const gap = (value: number, low: number, high: number): number =>
    Math.max(low - value, 0, value - high)
  return Math.hypot(
    gap(point.x, min.x, max.x),
    gap(point.y, min.y, max.y),
    gap(point.z, min.z, max.z),
  )
}

describe('the distance fade seen from the fit distance', () => {
  it('fades no exterior run at the fit distance for any preset, pane shape, or house shape', () => {
    const views = fitViews()
    const faded = views.flatMap(({ label, house, position }) =>
      house.runs
        .filter((run) => {
          const distance = distanceToRunRectangle(position, runRectangle(run, house.walls))
          return fadeAmount(distance, diagonalOf(house.framedBox)) !== 0
        })
        .map((run) => `${label}: ${run.wallId}`),
    )

    expect(views).toHaveLength(FIT_VIEW_COUNT)
    expect(faded).toEqual([])
  })

  it('keeps at least 0.40 diagonals between the fit camera and every point of the framed box', () => {
    const views = fitViews()
    const tooClose = views
      .filter(({ house, position }) => {
        const clearance = distanceToBox(position, house.framedBox)
        return clearance < LEAST_CLEARANCE_DIAGONALS * diagonalOf(house.framedBox)
      })
      .map(({ label }) => label)

    expect(views).toHaveLength(FIT_VIEW_COUNT)
    expect(tooClose).toEqual([])
  })
})
