import {
  drawnIndoorFaces,
  outdoorFaces,
  surfaceKey,
  wallFaceCovers,
  wallHeight,
  type DrawnIndoorFace,
  type OpeningSceneNode,
  type OutdoorFace,
  type WallFaceCovers,
  type WallSceneNode,
} from '../../core'
import { buildFloorWalls } from '../scene/wall-builder'
import type { MaterialProvider } from '../materials/material-provider'
import type { ElementBuilder, FloorBuildContext, KindBuild } from './element-builder'
import { sameRefs } from './same-refs'

interface WallBuildRecord {
  materials: MaterialProvider
  drawnWalls: string
  openings: readonly OpeningSceneNode[]
  outdoor: readonly OutdoorFace[]
  indoor: readonly DrawnIndoorFace[]
  /** What the finish regions cover, by value, so a new list of equal regions keeps the walls. */
  covers: string
}

const records = new WeakMap<KindBuild, WallBuildRecord>()

/**
 * What the walls are drawn from, by value. The roofs over a wall change on nearly every roof edit,
 * and only the stones of its openings read them, so they are left out.
 */
function drawnWallsOf(walls: readonly WallSceneNode[]): string {
  return JSON.stringify(walls.map((wall) => ({ ...wall, roofBelowTop: undefined })))
}

function hostedOpenings(openings: readonly OpeningSceneNode[]): OpeningSceneNode[] {
  return openings.filter((opening) => opening.hostWallId !== undefined)
}

function sameFaces(a: readonly OutdoorFace[], b: readonly OutdoorFace[]): boolean {
  return (
    a.length === b.length &&
    a.every((face, index) => {
      const other = b[index]
      return (
        face.wallId === other?.wallId &&
        face.side === other.side &&
        face.fromMm === other.fromMm &&
        face.toMm === other.toMm
      )
    })
  )
}

function drawnSurfaceKeys(faces: readonly DrawnIndoorFace[]): string[] {
  return faces.map((face) => surfaceKey(face.surface))
}

/** Compares what the faces draw and not their rooms, so a new room record keeps the walls. */
function sameDrawnFaces(a: readonly DrawnIndoorFace[], b: readonly DrawnIndoorFace[]): boolean {
  return sameFaces(a, b) && sameRefs(drawnSurfaceKeys(a), drawnSurfaceKeys(b))
}

function isReusable(record: WallBuildRecord | undefined, next: WallBuildRecord): boolean {
  return (
    record?.materials === next.materials &&
    record.drawnWalls === next.drawnWalls &&
    sameRefs(record.openings, next.openings) &&
    sameFaces(record.outdoor, next.outdoor) &&
    sameDrawnFaces(record.indoor, next.indoor) &&
    record.covers === next.covers
  )
}

function finishRegionCovers(
  walls: readonly WallSceneNode[],
  { planGeometry, finishRegions, paint }: FloorBuildContext,
): WallFaceCovers[] {
  if (planGeometry === undefined) return []
  const wallTopMm = Math.max(...walls.map(wallHeight))
  return wallFaceCovers({ geometry: planGeometry, wallTopMm, regions: finishRegions, paint })
}

function tagElements(group: KindBuild['group'], nodes: readonly WallSceneNode[]): void {
  const elements = new Map(nodes.map((node) => [node.id, node.element]))
  for (const mesh of group.children) {
    const element = elements.get(mesh.userData.entityId)
    if (element) mesh.userData.element = element
  }
}

export const wallBuilder: ElementBuilder<WallSceneNode> = {
  kind: 'wall',
  reconcile(nodes, context, previous) {
    const openings = hostedOpenings(context.nodesOf<OpeningSceneNode>('opening'))
    const { materials, paint, planGeometry } = context
    const outdoor = planGeometry ? outdoorFaces(planGeometry) : []
    const indoor = planGeometry ? drawnIndoorFaces(planGeometry, paint) : []
    const covers = finishRegionCovers(nodes, context)
    const inputs = {
      materials,
      drawnWalls: drawnWallsOf(nodes),
      openings,
      outdoor,
      indoor,
      covers: JSON.stringify(covers),
    }
    if (previous && isReusable(records.get(previous), inputs)) return previous
    const walls = [...nodes]
    const group = buildFloorWalls({
      walls,
      openings,
      materials,
      outdoor: { faces: outdoor, paint },
      indoor,
      regions: covers,
    })
    tagElements(group, walls)
    const result: KindBuild = { group, retired: previous ? [previous.group] : [], top: 0 }
    records.set(result, inputs)
    return result
  },
}
