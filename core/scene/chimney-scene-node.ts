import { chimneyFootprintCorners } from '../chimney/chimney-footprint'
import { chimneySegments, type ChimneySegment } from '../chimney/chimney-segments'
import type { RoofHeightQuery } from '../chimney/chimney-extent'
import { snapToDerivedGrid } from '../geometry/tolerance'
import { resolveGradeElevation } from '../model/site'
import type { Chimney, Point, Project } from '../model/types'
import type { SurfaceRef } from '../model/paint'

export const CHIMNEY_NODE_PREFIX = 'chimney:'
export const CHIMNEY_CAP_HEIGHT_MM = 75
export const CHIMNEY_CAP_OVERHANG_MM = 40

export interface ChimneyCap {
  height: number
  overhang: number
}

export interface ChimneySceneNode {
  /** `chimney:<chimneyId>:<floorId>`, one for each segment. */
  id: string
  kind: 'chimney'
  chimneyId: string
  floorId: string
  /** Plan corners in millimeters. */
  corners: [Point, Point, Point, Point]
  /** Millimeters from this floor's finished floor; negative below it. */
  bottom: number
  top: number
  /** On the last segment only. */
  cap?: ChimneyCap
  surface: SurfaceRef
  roofOver: boolean
}

/** The id a stack is selected by: the whole stack, not one segment. */
export function chimneySelectionId(chimneyId: string): string {
  return `${CHIMNEY_NODE_PREFIX}${chimneyId}`
}

function snapPoint(point: Point): Point {
  return { x: snapToDerivedGrid(point.x), y: snapToDerivedGrid(point.y) }
}

function segmentNode(
  chimney: Chimney,
  segment: ChimneySegment,
  roofOver: boolean,
): ChimneySceneNode {
  const [first, second, third, fourth] = chimneyFootprintCorners(chimney)
  return {
    id: `${chimneySelectionId(chimney.id)}:${segment.floorId}`,
    kind: 'chimney',
    chimneyId: chimney.id,
    floorId: segment.floorId,
    corners: [snapPoint(first), snapPoint(second), snapPoint(third), snapPoint(fourth)],
    bottom: snapToDerivedGrid(segment.bottom),
    top: snapToDerivedGrid(segment.top),
    ...(segment.isLast
      ? { cap: { height: CHIMNEY_CAP_HEIGHT_MM, overhang: CHIMNEY_CAP_OVERHANG_MM } }
      : {}),
    surface: { kind: 'chimney', chimneyId: chimney.id },
    roofOver,
  }
}

/** One node for each floor each stack crosses, stack by stack. */
export function deriveChimneyNodes(
  project: Project,
  roofHeightAt: RoofHeightQuery,
): ChimneySceneNode[] {
  const context = {
    floors: project.floors,
    gradeElevation: resolveGradeElevation(project.site),
    roofHeightAt,
  }
  return (project.chimneys ?? []).flatMap((chimney) => {
    const { extent, segments } = chimneySegments(chimney, context)
    return segments.map((segment) => segmentNode(chimney, segment, extent.roofOver))
  })
}
