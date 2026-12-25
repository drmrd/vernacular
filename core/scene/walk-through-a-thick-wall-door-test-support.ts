import { linePath } from '../geometry/wall-path'
import { effectiveWallThickness } from './construction-profile'
import type { OpeningSceneNode, WallSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'
import { advanceWalk, type WalkInput, type WalkState } from './walk-camera'
import {
  passableDoorIds,
  wallSegmentsForWalk,
  type PlanarPoint,
  type WallSegment,
} from './walk-collision'

export const RADIUS_MM = 250
export const WALL_LENGTH_MM = 6000
export const MIDDLE_MM = 3000
const EYE_HEIGHT_MM = 1700
const DEFAULT_FPS = 60

/** What the wall is made of; a construction profile sets the thickness that is drawn. */
export type WallBuild = Pick<WallSceneNode, 'thickness' | 'constructionProfile'>

export interface Door {
  width: number
  center?: number
}

/** The stretch of the wall a piece covers, from and to along the wall, in millimeters. */
export type Stretch = readonly [number, number]

/** A wall along plan x from the origin, so its centerline is the world x axis. */
function wallNode(build: WallBuild): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:w',
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }),
    ...build,
  })
}

export function halfOf(build: WallBuild): number {
  return effectiveWallThickness(wallNode(build)) / 2
}

function doorNode({ width, center = MIDDLE_MM }: Door): OpeningSceneNode {
  return sceneNode<OpeningSceneNode>({
    id: `opening:at-${center}`,
    kind: 'opening',
    floorId: 'g',
    type: 'single-swing-door',
    hostWallId: 'w',
    center: { x: center, y: 0 },
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width,
    height: 2032,
    sillHeight: 0,
    hostThickness: 150,
    orientation: { hinge: 'start', facing: 'positive' },
  })
}

/** The walk segments of the wall with these doors, all open unless `shut` is asked for. */
export function wallWithDoors(
  build: WallBuild,
  doors: readonly Door[],
  leaves: 'open' | 'shut' = 'open',
): WallSegment[] {
  const openings = doors.map(doorNode)
  const opened = new Set(leaves === 'open' ? openings.map((each) => each.id) : [])
  return wallSegmentsForWalk([wallNode(build)], openings, passableDoorIds(openings, opened))
}

export interface Walk {
  from: PlanarPoint
  /** The held movement key. The walker faces world -z, so `forward` lowers z. */
  key: 'forward' | 'back' | 'left' | 'right'
  fps?: number
  seconds?: number
}

const NO_INPUT: WalkInput = {
  forward: false,
  back: false,
  left: false,
  right: false,
  yawDelta: 0,
  pitchDelta: 0,
}

/** Holds one key frame by frame and returns where the walker stood after each frame. */
export function walk(
  segments: readonly WallSegment[],
  { from, key, fps = DEFAULT_FPS, seconds = 2 }: Walk,
): PlanarPoint[] {
  let state: WalkState = { position: { x: from.x, y: EYE_HEIGHT_MM, z: from.z }, yaw: 0, pitch: 0 }
  return Array.from({ length: fps * seconds }, () => {
    const input = { ...NO_INPUT, [key]: true }
    state = advanceWalk(state, input, 1 / fps, { segments, radius: RADIUS_MM })
    return { x: state.position.x, z: state.position.z }
  })
}

/** The solid stretches of the wall left beside these doors. */
export function piecesBeside(...doors: readonly Door[]): Stretch[] {
  const gaps = doors
    .map(({ width, center = MIDDLE_MM }) => [center - width / 2, center + width / 2] as const)
    .sort(([a], [b]) => a - b)
  const edges = [0, ...gaps.flat(), WALL_LENGTH_MM]
  return Array.from({ length: gaps.length + 1 }, (_, i) => [edges[2 * i]!, edges[2 * i + 1]!])
}

/** The smallest distance from any of the points to any solid piece of a wall `2 * half` thick. */
export function nearest(
  path: readonly PlanarPoint[],
  pieces: readonly Stretch[],
  half: number,
): number {
  const distances = path.flatMap(({ x, z }) =>
    pieces.map(([from, to]) =>
      Math.hypot(Math.max(from - x, x - to, 0), Math.max(Math.abs(z) - half, 0)),
    ),
  )
  return Math.min(...distances)
}
