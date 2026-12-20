import { chimneyFootprintCorners } from '../chimney/chimney-footprint'
import { chimneySegments, type ChimneySegment } from '../chimney/chimney-segments'
import type { RoofHeightQuery } from '../chimney/chimney-extent'
import { snapPointToDerivedGrid, snapToDerivedGrid } from '../geometry/tolerance'
import { resolveGradeElevation } from '../model/site'
import type { Chimney, Point, Project } from '../model/types'
import type { SurfaceRef } from '../model/paint'
import type { ElementSceneNode } from '../elements/element-scene-node'

export const CHIMNEY_NODE_PREFIX = 'chimney:'
export const CHIMNEY_CAP_HEIGHT_MM = 75
export const CHIMNEY_CAP_OVERHANG_MM = 40

export interface ChimneyCap {
  height: number
  overhang: number
}

export interface ChimneySceneNode extends ElementSceneNode {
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
  /** On the last segment only, never taller than that segment, and absent when it has no height. */
  cap?: ChimneyCap
  /** On the lowest segment only: no segment of the stack stands below to close it. */
  isLowest?: true
  surface: SurfaceRef
  roofOver: boolean
}

/** The id a stack is selected by: the whole stack, not one segment. */
export function chimneySelectionId(chimneyId: string): string {
  return `${CHIMNEY_NODE_PREFIX}${chimneyId}`
}

interface SegmentNodeOptions {
  corners: ChimneySceneNode['corners']
  roofOver: boolean
}

function capFor(isLast: boolean, bottom: number, top: number): { cap?: ChimneyCap } {
  if (!isLast || top === bottom) return {}
  return {
    cap: {
      height: Math.min(CHIMNEY_CAP_HEIGHT_MM, top - bottom),
      overhang: CHIMNEY_CAP_OVERHANG_MM,
    },
  }
}

function segmentNode(
  chimney: Chimney,
  segment: ChimneySegment,
  { corners, roofOver }: SegmentNodeOptions,
): ChimneySceneNode {
  const bottom = snapToDerivedGrid(segment.bottom)
  const top = snapToDerivedGrid(segment.top)
  return {
    id: `${chimneySelectionId(chimney.id)}:${segment.floorId}`,
    kind: 'chimney',
    element: { kind: 'chimney', id: chimney.id },
    chimneyId: chimney.id,
    floorId: segment.floorId,
    corners,
    bottom,
    top,
    ...capFor(segment.isLast, bottom, top),
    ...(segment.floorId === chimney.baseFloorId && { isLowest: true }),
    surface: { kind: 'chimney', chimneyId: chimney.id },
    roofOver,
  }
}

/**
 * One node for each floor each stack crosses, stack by stack. A stack whose base floor is not in
 * the project is skipped. Floors sharing an elevation get one node, for the first in project order.
 */
export function deriveChimneyNodes(
  project: Project,
  roofHeightAt: RoofHeightQuery,
): ChimneySceneNode[] {
  const context = {
    floors: project.floors,
    gradeElevation: resolveGradeElevation(project.site),
    roofHeightAt,
  }
  const stacks = (project.chimneys ?? []).filter((chimney) =>
    project.floors.some((floor) => floor.id === chimney.baseFloorId),
  )
  return stacks.flatMap((chimney) => {
    const { extent, segments } = chimneySegments(chimney, context)
    const [first, second, third, fourth] = chimneyFootprintCorners(chimney)
    const corners: ChimneySceneNode['corners'] = [
      snapPointToDerivedGrid(first),
      snapPointToDerivedGrid(second),
      snapPointToDerivedGrid(third),
      snapPointToDerivedGrid(fourth),
    ]
    const options = { corners, roofOver: extent.roofOver }
    return segments.map((segment) => segmentNode(chimney, segment, options))
  })
}
