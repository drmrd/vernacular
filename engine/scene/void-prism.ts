import * as THREE from 'three'

import { LENGTH_TOLERANCE_MM, planToWorld } from '../../core'

import { COMPONENTS_PER_VERTEX, type FaceCorner } from './geometry-utils'

export const CORNERS_PER_TRIANGLE = 3
const FEWEST_FACE_CORNERS = CORNERS_PER_TRIANGLE
const UP = new THREE.Vector3(0, 1, 0)

/** A flat convex face, or one that a cut left empty. */
type Face = readonly THREE.Vector3[]

/** The space inside a set of planes, each facing the inside. */
export type Prism = readonly THREE.Plane[]

function middleOf(corners: Face): THREE.Vector3 {
  return corners
    .reduce((sum, corner) => sum.add(corner), new THREE.Vector3())
    .divideScalar(corners.length)
}

/** The prism that a convex ring sweeps along a direction, endless both ways. */
export function prismAlong(direction: THREE.Vector3, ring: Face): Prism {
  const middle = middleOf(ring)
  return ring.map((from, index) => {
    const to = ring[(index + 1) % ring.length]!
    const side = new THREE.Plane().setFromCoplanarPoints(from, to, from.clone().add(direction))
    return side.distanceToPoint(middle) < 0 ? side.negate() : side
  })
}

/** The plane of a ring of flat corners, some of which can be in one line. */
function planeOf(ring: Face): THREE.Plane {
  const [first] = ring as [THREE.Vector3]
  const doubleArea = new THREE.Vector3()
  for (const [index, corner] of ring.entries()) {
    const next = ring[(index + 1) % ring.length]!
    doubleArea.add(corner.clone().sub(first).cross(next.clone().sub(first)))
  }
  return new THREE.Plane().setFromNormalAndCoplanarPoint(doubleArea.normalize(), first)
}

/** The space under a flat convex part of a top, with no floor. */
export function spaceUnder(part: readonly FaceCorner[]): Prism {
  const ring = part.map(({ plan, height }) => {
    const { x, y, z } = planToWorld(plan, height)
    return new THREE.Vector3(x, y, z)
  })
  const top = planeOf(ring)
  return [...prismAlong(UP, ring), top.normal.y > 0 ? top.negate() : top]
}

/** The part of the face on the front of the plane; none where the face only touches the plane. */
function inFrontOf(face: Face, plane: THREE.Plane): Face {
  const distances = face.map((corner) => plane.distanceToPoint(corner))
  if (!distances.some((distance) => distance > LENGTH_TOLERANCE_MM)) return []
  return face.flatMap((corner, index) => {
    const next = (index + 1) % face.length
    const [here, there] = [distances[index]!, distances[next]!]
    const kept = here >= -LENGTH_TOLERANCE_MM ? [corner] : []
    const isCrossed =
      Math.min(here, there) < -LENGTH_TOLERANCE_MM && Math.max(here, there) > LENGTH_TOLERANCE_MM
    if (!isCrossed) return kept
    return [...kept, corner.clone().lerp(face[next]!, here / (here - there))]
  })
}

/** The part of the face inside the prism. */
export function partInside(face: Face, prism: Prism): Face {
  return prism.reduce(inFrontOf, face)
}

/** The convex parts of the face outside the prism; the face itself where none of it is inside. */
function partsOutside(face: Face, prism: Prism): Face[] {
  if (partInside(face, prism).length === 0) return [face]
  const parts: Face[] = []
  let rest = face
  for (const side of prism) {
    parts.push(inFrontOf(rest, side.clone().negate()))
    rest = inFrontOf(rest, side)
  }
  return parts.filter((part) => part.length > 0)
}

/** The triangles of a face, around its middle where it has more than three corners. */
export function positionsOf(face: Face): number[] {
  if (face.length < FEWEST_FACE_CORNERS) return []
  if (face.length === FEWEST_FACE_CORNERS) return face.flatMap((corner) => corner.toArray())
  const middle = middleOf(face)
  return face.flatMap((corner, index) =>
    [middle, corner, face[(index + 1) % face.length]!].flatMap((point) => point.toArray()),
  )
}

/** The corners of the triangles, three for each. */
export function verticesOf(positions: number[]): THREE.Vector3[] {
  return Array.from({ length: positions.length / COMPONENTS_PER_VERTEX }, (_, index) =>
    new THREE.Vector3().fromArray(positions, index * COMPONENTS_PER_VERTEX),
  )
}

/** The corners of the triangles, grouped by triangle. */
export function cornerTriplesOf(
  positions: number[],
): [THREE.Vector3, THREE.Vector3, THREE.Vector3][] {
  const vertices = verticesOf(positions)
  return Array.from(
    { length: vertices.length / CORNERS_PER_TRIANGLE },
    (_, index) =>
      vertices.slice(index * CORNERS_PER_TRIANGLE, (index + 1) * CORNERS_PER_TRIANGLE) as [
        THREE.Vector3,
        THREE.Vector3,
        THREE.Vector3,
      ],
  )
}

/** What is left of the triangles outside all of the prisms. */
export function trianglesOutside(positions: number[], prisms: readonly Prism[]): number[] {
  const triangles: Face[] = cornerTriplesOf(positions)
  return prisms
    .reduce((faces, prism) => faces.flatMap((face) => partsOutside(face, prism)), triangles)
    .flatMap(positionsOf)
}
