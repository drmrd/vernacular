import * as THREE from 'three'

import { LENGTH_TOLERANCE_MM } from '../../core'

import { omitFromEdgeOverlay } from './edge-overlay'
import { SLAB_SIDE_FACE_INSET_MM, type GeometrySection } from './geometry-utils'
import { CORNERS_PER_TRIANGLE, verticesOf } from './void-prism'

/** As far as a flat part of a top is above the cut part beside it where the roof meets them. */
const ACROSS_THE_GAP_MM = SLAB_SIDE_FACE_INSET_MM + LENGTH_TOLERANCE_MM

/** The edges of all triangles of the sections, each in the direction of the winding. */
export function triangleEdges(sections: readonly GeometrySection[]): THREE.Line3[] {
  const vertices = sections.flatMap(({ positions }) => verticesOf(positions))
  return vertices.map((from, index) => {
    const isLastCorner = index % CORNERS_PER_TRIANGLE === CORNERS_PER_TRIANGLE - 1
    const next = isLastCorner ? index + 1 - CORNERS_PER_TRIANGLE : index + 1
    return new THREE.Line3(from, vertices[next])
  })
}

/** Whether the edge runs along the others, which can be split at other corners than the edge. */
function runsAlong(edge: THREE.Line3, others: readonly THREE.Line3[]): boolean {
  const nearest = new THREE.Vector3()
  const middle = edge.getCenter(new THREE.Vector3())
  return [edge.start, edge.end, middle].every((point) =>
    others.some(
      (other) =>
        other.closestPointToPoint(point, true, nearest).distanceTo(point) <= ACROSS_THE_GAP_MM,
    ),
  )
}

/**
 * Makes the edge overlay draw no line along the cut parts of the top, which lie just under the
 * roofing (ADR-0297): a line takes its depth from its edge and would show through. That includes the
 * edge of a flat part where the roof meets it, and the edges inside the thin upright face between the
 * two parts, whose triangles can differ in their normals by the rounding of a mesh corner. An edge of
 * the full height beyond the end of a roof keeps its line. A top that is flat at `flatHeight` changes
 * nothing.
 */
export function omitCutTopEdges(
  mesh: THREE.Mesh,
  sections: readonly GeometrySection[],
  flatHeight: number,
): void {
  const cutEdges = triangleEdges(sections.filter(({ role }) => role === 'top')).filter(
    ({ start, end }) => Math.max(start.y, end.y) < flatHeight - LENGTH_TOLERANCE_MM,
  )
  omitEdgesAlong(mesh, sections, cutEdges)
}

/** Makes the edge overlay draw no line on the mesh along the edges of a top that the roof lowers. */
export function omitEdgesAlong(
  mesh: THREE.Mesh,
  sections: readonly GeometrySection[],
  cutEdges: readonly THREE.Line3[],
): void {
  if (cutEdges.length === 0) return
  const underTheRoof = triangleEdges(sections).filter((edge) => runsAlong(edge, cutEdges))
  // Either of the two faces at an edge can give the line its direction.
  const lines = underTheRoof.flatMap(({ start, end }) => [start, end, end, start])
  omitFromEdgeOverlay(
    mesh,
    lines.flatMap((point) => point.toArray()),
  )
}
