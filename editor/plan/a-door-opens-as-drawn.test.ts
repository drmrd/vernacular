import { describe, expect, it } from 'vitest'

import {
  builtinElementTypes,
  createOpening,
  createWall,
  deriveSceneGraph,
  openingMotion,
  planToWorld,
  type ElementType,
  type OpeningOrientation,
  type OpeningSceneNode,
  type Point,
  type Vector3,
} from '../../core'
import { floorWithWalls, GROUND, projectOf } from '../../core/scene/room-cut-test-support'

import { swingLeafGeometry } from './opening-geometry'

const LEAF_TOLERANCE_MM = 0.001
const WALL_START: Point = { x: 1000, y: 2000 }
const WALL_LENGTH_MM = 4000
const HALF_TURN_DEGREES = 180
const WALL_DIRECTIONS_DEGREES = [0, 180, 90, 30, 200]
/** A wall off both axes, for the cases that do not sweep the direction. */
const SLANTED_WALL_DEGREES = 30

const ORIENTATIONS: OpeningOrientation[] = [
  { hinge: 'start', facing: 'positive' },
  { hinge: 'start', facing: 'negative' },
  { hinge: 'end', facing: 'positive' },
  { hinge: 'end', facing: 'negative' },
]

interface Placement {
  type: string
  orientation: OpeningOrientation
  degrees: number
}

function openingOnAWall({ type, orientation, degrees }: Placement): OpeningSceneNode {
  const radians = (degrees * Math.PI) / HALF_TURN_DEGREES
  const end = {
    x: WALL_START.x + Math.cos(radians) * WALL_LENGTH_MM,
    y: WALL_START.y + Math.sin(radians) * WALL_LENGTH_MM,
  }
  const wall = createWall(WALL_START, end, { id: 'wall' })
  const opening = createOpening({
    type,
    hostWallId: wall.id,
    position: WALL_LENGTH_MM / 2,
    orientation,
  })
  const floor = { ...floorWithWalls(GROUND, 0, [wall]), openings: [opening] }
  const [node] = deriveSceneGraph(projectOf([floor])).openings
  if (node === undefined) {
    throw new Error(`no ${type} was derived on the wall`)
  }
  return node
}

/** The plan point, at the height of the hinge, after the opening motion has turned it. */
function turnedByTheMotion(node: OpeningSceneNode, shut: Point, height?: number): Vector3 {
  const motion = openingMotion(node.type, node)
  if (motion.kind !== 'hinge') {
    throw new Error(`expected a hinge motion, received ${motion.kind}`)
  }
  const { pivot, axis: k, openAngle } = motion
  const world = planToWorld(shut, height ?? pivot.y)
  const v = { x: world.x - pivot.x, y: world.y - pivot.y, z: world.z - pivot.z }
  const cos = Math.cos(openAngle)
  const sin = Math.sin(openAngle)
  const along = (k.x * v.x + k.y * v.y + k.z * v.z) * (1 - cos)
  return {
    x: pivot.x + v.x * cos + (k.y * v.z - k.z * v.y) * sin + k.x * along,
    y: pivot.y + v.y * cos + (k.z * v.x - k.x * v.z) * sin + k.y * along,
    z: pivot.z + v.z * cos + (k.x * v.y - k.y * v.x) * sin + k.z * along,
  }
}

function missedByMm(actual: Vector3, expected: Vector3): number {
  return Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z)
}

function shifted(point: Point, direction: Point, millimeters: number): Point {
  return { x: point.x + direction.x * millimeters, y: point.y + direction.y * millimeters }
}

function facingSign(orientation: OpeningOrientation): number {
  return orientation.facing === 'positive' ? 1 : -1
}

/** The shut and the open place in plan of the free edge of a leaf that fills the opening. */
function freeEdgeOf(node: OpeningSceneNode): { shut: Point; open: Point } {
  const towardHinge = node.orientation.hinge === 'start' ? -1 : 1
  const hingeJamb = shifted(node.center, node.along, (towardHinge * node.width) / 2)
  return {
    shut: shifted(node.center, node.along, (-towardHinge * node.width) / 2),
    open: shifted(hingeJamb, node.normal, facingSign(node.orientation) * node.width),
  }
}

function openingTypeIds(matches: (opening: NonNullable<ElementType['opening']>) => boolean) {
  return Object.values(builtinElementTypes.entries)
    .filter((entry) => entry.opening !== undefined && matches(entry.opening))
    .map((entry) => entry.id)
    .sort()
}

const ONE_LEAF_TYPES = openingTypeIds(
  ({ family, double, hingeEdge }) =>
    (['swing', 'fold', 'pivot'].includes(family) && double !== true) || hingeEdge === 'jamb',
)
const DOUBLE_LEAF_TYPES = openingTypeIds(({ double }) => double === true)

function withEachOrientation(types: readonly string[]) {
  return types.flatMap((type) =>
    ORIENTATIONS.map((orientation) => ({ type, orientation, ...orientation })),
  )
}

describe('a swing door in the 3D view', () => {
  const placements = WALL_DIRECTIONS_DEGREES.flatMap((degrees) =>
    ORIENTATIONS.map((orientation) => ({ degrees, orientation, ...orientation })),
  )

  it.each(placements)(
    'opens to where the plan draws it: hinge $hinge, facing $facing, wall at $degrees degrees',
    ({ degrees, orientation }) => {
      const door = openingOnAWall({ type: 'single-swing-door', orientation, degrees })
      const drawn = swingLeafGeometry(door)

      const turned = turnedByTheMotion(door, drawn.closed)

      const onThePlan = planToWorld(drawn.leafEnd, turned.y)
      expect(missedByMm(turned, onThePlan)).toBeLessThan(LEAF_TOLERANCE_MM)
    },
  )
})

describe('a leaf that hinges on a jamb', () => {
  it('is what every registered swing, folding, pivot, and casement type has', () => {
    expect(ONE_LEAF_TYPES).toEqual([
      'bifold-door',
      'casement-window',
      'dutch-door',
      'pivot-door',
      'single-swing-door',
    ])
    expect(DOUBLE_LEAF_TYPES).toEqual(['double-swing-door', 'french-door'])
  })

  it.each(withEachOrientation(ONE_LEAF_TYPES))(
    'of a $type, hinge $hinge, opens its free edge on the $facing side',
    ({ type, orientation }) => {
      const node = openingOnAWall({ type, orientation, degrees: SLANTED_WALL_DEGREES })
      const edge = freeEdgeOf(node)

      const turned = turnedByTheMotion(node, edge.shut)

      expect(missedByMm(turned, planToWorld(edge.open, turned.y))).toBeLessThan(LEAF_TOLERANCE_MM)
    },
  )

  it.each(withEachOrientation(DOUBLE_LEAF_TYPES))(
    'of a $type turning as one part, hinge $hinge, opens on the $facing side',
    ({ type, orientation }) => {
      const node = openingOnAWall({ type, orientation, degrees: SLANTED_WALL_DEGREES })
      const edge = freeEdgeOf(node)

      const turned = turnedByTheMotion(node, edge.shut)

      expect(missedByMm(turned, planToWorld(edge.open, turned.y))).toBeLessThan(LEAF_TOLERANCE_MM)
    },
  )
})

describe('a crank window that hinges on its head or its sill', () => {
  it.each(withEachOrientation(['awning-window', 'hopper-window']))(
    'of an $type, hinge $hinge, cranks its free edge to the $facing side',
    ({ type, orientation }) => {
      const node = openingOnAWall({ type, orientation, degrees: SLANTED_WALL_DEGREES })
      const head = node.sillHeight + node.height
      const freeEdgeHeight = type === 'awning-window' ? node.sillHeight : head
      const hingeHeight = type === 'awning-window' ? head : node.sillHeight
      const open = shifted(node.center, node.normal, facingSign(orientation) * node.height)

      const turned = turnedByTheMotion(node, node.center, freeEdgeHeight)

      expect(missedByMm(turned, planToWorld(open, hingeHeight))).toBeLessThan(LEAF_TOLERANCE_MM)
    },
  )
})
