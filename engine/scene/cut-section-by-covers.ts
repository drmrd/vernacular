import type { Vector3 } from 'three'

import {
  cutTrianglesByCovers,
  type Point,
  type SurfaceRef,
  type Triangle,
  type Vector3 as WorldPoint,
} from '../../core'

import { COMPONENTS_PER_VERTEX, type GeometrySection } from './geometry-utils'
import { cornerTriplesOf, verticesOf } from './void-prism'

/** The plane that a flat section is cut in, and the way back from it to the world. */
export interface SectionPlane {
  toPlane: (world: Vector3) => Point
  toWorld: (point: Point) => WorldPoint
}

/** One cell of a cut section, with the surface of the cover that holds it, if any. */
export interface SectionCell {
  section: GeometrySection
  surface?: SurfaceRef | undefined
}

export function firstVertexOf({ positions }: GeometrySection): Vector3 {
  return verticesOf(positions.slice(0, COMPONENTS_PER_VERTEX))[0]!
}

/**
 * A flat section cut by covers, topmost first: a cell for each cover, and one for what no cover
 * holds. A section that no cover touches is given back as it is.
 */
export function cutSectionByCovers(
  section: GeometrySection,
  covers: readonly { surface: SurfaceRef; pieces: readonly (readonly Point[])[] }[],
  { toPlane, toWorld }: SectionPlane,
): SectionCell[] {
  const triangles: Triangle[] = cornerTriplesOf(section.positions).map(
    ([a, b, c]) => [toPlane(a), toPlane(b), toPlane(c)] as const,
  )
  const cells = cutTrianglesByCovers(
    triangles,
    covers.map(({ pieces }) => pieces),
  )
  if (cells.every(({ cover }) => cover === undefined)) return [{ section }]
  return cells.map((cell) => {
    const positions = cell.triangles.flat().flatMap((point: Point) => {
      const { x, y, z } = toWorld(point)
      return [x, y, z]
    })
    const surface = cell.cover === undefined ? undefined : covers[cell.cover]!.surface
    return { section: { ...section, positions }, surface }
  })
}
