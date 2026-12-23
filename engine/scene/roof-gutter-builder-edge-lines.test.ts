import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Point, RoofSceneNode } from '../../core'
import {
  gutteredGableRoof,
  HOUSE_GUTTER,
  hipRoofWithGutters,
} from '../../core/roof/roof-gutter-samples-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'

import { addEdgeOverlay } from './edge-overlay'
import { buildRoofGutters } from './roof-gutter-builder'
import { gutteredRoofNode } from './roof-gutter-node-test-support'
import { meshesOf } from './wall-test-support'

/** A line nearer than this to a plane at both of its ends is drawn on that plane. */
const IN_PLANE_MM = 0.5
/** Two lines this near in plan, and at the floor in height, are one shared edge. */
const SHARED_MM = 0.05
/** Above the floor, how far the tops of a shared upright edge may differ along the roof slope. */
const TOP_MM = 1

/** One line that the edge overlay draws, and the lining piece that it belongs to. */
interface EdgeLine {
  piece: number
  ends: readonly [THREE.Vector3, THREE.Vector3]
}

interface NamedPlane {
  name: string
  plane: THREE.Plane
}

const CASES: { gutters: string; node: RoofSceneNode }[] = [
  {
    gutters: 'one gutter along a full hip eave',
    node: gutteredRoofNode(hipRoofWithGutters({ south: HOUSE_GUTTER })),
  },
  {
    gutters: 'gutters that stop at gable rakes',
    node: gutteredRoofNode(gutteredGableRoof()),
  },
  {
    gutters: 'two gutters that miter open',
    node: gutteredRoofNode(hipRoofWithGutters({ south: HOUSE_GUTTER, west: HOUSE_GUTTER })),
  },
]

function edgeLinesOf(node: RoofSceneNode): EdgeLine[] {
  const group = buildRoofGutters(node, new NeutralMaterialProvider())
  addEdgeOverlay(group)
  group.updateMatrixWorld(true)
  return meshesOf(group).flatMap((mesh, piece) => {
    const overlay = mesh.children.find((child) => child instanceof THREE.LineSegments)
    if (overlay === undefined) throw new Error('a lining mesh has no edge lines')
    const positions = overlay.geometry.getAttribute('position')
    const vertex = (at: number): THREE.Vector3 =>
      new THREE.Vector3().fromBufferAttribute(positions, at).applyMatrix4(overlay.matrixWorld)
    return Array.from({ length: positions.count / 2 }, (_, line) => ({
      piece,
      ends: [vertex(2 * line), vertex(2 * line + 1)] as const,
    }))
  })
}

/** The upright plane through two plan points. */
function uprightPlane(name: string, from: Point, to: Point): NamedPlane {
  const start = new THREE.Vector3(from.x, 0, 0 - from.y)
  const along = new THREE.Vector3(to.x, 0, 0 - to.y).sub(start)
  const normal = along.cross(new THREE.Vector3(0, 1, 0)).normalize()
  return { name, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, start) }
}

function outerPlanesOf({ fascias, eaveEnds }: RoofSceneNode): NamedPlane[] {
  const ofFascias = fascias.map(({ edgeId, from, to }) =>
    uprightPlane(`${edgeId} fascia`, from, to),
  )
  const ofEaveEnds = eaveEnds
    .filter((end) => end.kind === 'end')
    .map(({ edgeId, corners }) => {
      const [first] = corners
      const reach = (point: Point): number => Math.hypot(point.x - first.x, point.y - first.y)
      const farthest = corners.reduce<Point>(
        (far, point) => (reach(point) > reach(far) ? point : far),
        first,
      )
      return uprightPlane(`${edgeId} eave end`, first, farthest)
    })
  return [...ofFascias, ...ofEaveEnds]
}

/** A point of the scene as plan x, height, plan y, for a failure that can be read. */
const written = ({ x, y, z }: THREE.Vector3): string =>
  `(${x.toFixed(1)}, ${y.toFixed(1)}, ${(0 - z).toFixed(1)})`

const writtenLine = ({ ends: [from, to] }: EdgeLine): string => `${written(from)} ${written(to)}`

const liesIn = ({ ends }: EdgeLine, { plane }: NamedPlane): boolean =>
  ends.every((end) => Math.abs(plane.distanceToPoint(end)) < IN_PLANE_MM)

describe.each(CASES)('the edge lines of the lining of $gutters', ({ node }) => {
  const lines = edgeLinesOf(node)
  const floorHeight = node.gutters.floors[0]!.height
  const isOnFloor = (point: THREE.Vector3): boolean => Math.abs(point.y - floorHeight) < SHARED_MM

  const isSamePoint = (a: THREE.Vector3, b: THREE.Vector3): boolean =>
    Math.hypot(a.x - b.x, a.z - b.z) < SHARED_MM &&
    Math.abs(a.y - b.y) < (isOnFloor(a) ? SHARED_MM : TOP_MM)

  const isSameLine = ({ ends: [a, b] }: EdgeLine, { ends: [c, d] }: EdgeLine): boolean =>
    (isSamePoint(a, c) && isSamePoint(b, d)) || (isSamePoint(a, d) && isSamePoint(b, c))

  /** An edge of the floor, or an upright edge: the trough stays open only along its rim. */
  const isJoint = ({ ends: [a, b] }: EdgeLine): boolean =>
    (isOnFloor(a) && isOnFloor(b)) || Math.hypot(a.x - b.x, a.z - b.z) < SHARED_MM

  it('keep out of the plane of every fascia and of every eave end', () => {
    const planes = outerPlanesOf(node)
    const onOutside = planes.flatMap((outer) =>
      lines
        .filter((line) => liesIn(line, outer))
        .map((line) => `${outer.name} ${writtenLine(line)}`),
    )

    expect(planes.length).toBeGreaterThan(0)
    expect(lines.length).toBeGreaterThan(0)
    expect(onOutside).toEqual([])
  })

  it('pair up along the floor and the corners, so the lining has no crack', () => {
    const joints = lines.filter(isJoint)
    const unshared = joints.filter(
      (joint) =>
        lines.filter((other) => other.piece !== joint.piece && isSameLine(joint, other)).length !==
        1,
    )

    expect(joints.length).toBeGreaterThan(0)
    expect(unshared.map(writtenLine)).toEqual([])
  })
})
