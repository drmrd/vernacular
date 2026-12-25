import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { HOUSE_GUTTER, hipRoofWithGutters } from '../../core/roof/roof-gutter-samples-test-support'

import {
  drawnLinesOf,
  eaveEndPlanesOf,
  fasciaPlanesOf,
  liesIn,
  liningCase,
  LINING_CASES,
  pieceEdgesOf,
  SHARED_MM,
  writtenLine,
  type PieceEdge,
} from './roof-gutter-edge-lines-test-support'

/** Above the floor, how far the tops of a shared upright edge may differ along the roof slope. */
const TOP_MM = 1

/** As wide as the overhang of the house, so the back of each trough is on the plate line. */
const FULL_WIDTH_GUTTER = { ...HOUSE_GUTTER, width: 400 }
const CASES = [
  ...LINING_CASES,
  liningCase(
    'two mitered gutters as wide as the overhang',
    hipRoofWithGutters({ south: FULL_WIDTH_GUTTER, west: FULL_WIDTH_GUTTER }),
  ),
]

describe.each(CASES)('the edges of the lining of $gutters', (lining) => {
  const { node } = lining
  const edges = pieceEdgesOf(node)
  const floorHeight = node.gutters.floors[0]!.height
  const isOnFloor = (point: THREE.Vector3): boolean => Math.abs(point.y - floorHeight) < SHARED_MM

  const isSamePoint = (a: THREE.Vector3, b: THREE.Vector3): boolean =>
    Math.hypot(a.x - b.x, a.z - b.z) < SHARED_MM &&
    Math.abs(a.y - b.y) < (isOnFloor(a) ? SHARED_MM : TOP_MM)

  const isSameEdge = ({ ends: [a, b] }: PieceEdge, { ends: [c, d] }: PieceEdge): boolean =>
    (isSamePoint(a, c) && isSamePoint(b, d)) || (isSamePoint(a, d) && isSamePoint(b, c))

  /** An edge of the floor, or an upright edge: the trough stays open only along its rim. */
  const isJoint = ({ ends: [a, b] }: PieceEdge): boolean =>
    (isOnFloor(a) && isOnFloor(b)) || Math.hypot(a.x - b.x, a.z - b.z) < SHARED_MM

  it('keep out of the plane of every fascia and of every eave end', () => {
    const planes = [...fasciaPlanesOf(node), ...eaveEndPlanesOf(lining)]
    const lines = [...edges.map((edge) => edge.ends), ...drawnLinesOf(node)]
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
    const joints = edges.filter(isJoint)
    const unshared = joints.filter(
      (joint) =>
        edges.filter((other) => other.piece !== joint.piece && isSameEdge(joint, other)).length !==
        1,
    )

    expect(joints.length).toBeGreaterThan(0)
    expect(unshared.map((edge) => writtenLine(edge.ends))).toEqual([])
  })
})
