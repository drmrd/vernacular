import {
  cutTrianglesByCovers,
  planToWorld,
  worldToPlan,
  type CeilingCovers,
  type Point,
  type Triangle,
} from '../../core'

import type { GeometrySection } from './geometry-utils'
import { cornerTriplesOf, verticesOf } from './void-prism'

function trianglesInPlan(positions: number[]): Triangle[] {
  return cornerTriplesOf(positions).map(
    ([a, b, c]) => [worldToPlan(a), worldToPlan(b), worldToPlan(c)] as const,
  )
}

function positionsAt(height: number, triangles: readonly Triangle[]): number[] {
  return triangles.flat().flatMap((point: Point) => {
    const { x, y, z } = planToWorld(point, height)
    return [x, y, z]
  })
}

/**
 * The flat section of a ceiling cut by the covers on it: a section for each cover, and one for what
 * no cover holds. A region is part of the ceiling and never a mesh below it (ADR-0326).
 */
export function withCeilingRegions(
  section: GeometrySection,
  covers: CeilingCovers['covers'],
): GeometrySection[] {
  const cells = cutTrianglesByCovers(
    trianglesInPlan(section.positions),
    covers.map(({ pieces }) => pieces),
  )
  if (cells.every(({ cover }) => cover === undefined)) return [section]
  const height = verticesOf(section.positions)[0]!.y
  return cells.map(({ cover, triangles }) => {
    const positions = positionsAt(height, triangles)
    return cover === undefined
      ? { ...section, positions }
      : { ...section, positions, ref: covers[cover]!.surface }
  })
}
