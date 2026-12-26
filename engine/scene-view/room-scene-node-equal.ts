import type {
  OutlineWallFace,
  PlanEdge,
  PlanRegion,
  Point,
  RoomCut,
  RoomSceneNode,
} from '../../core'

function pointsEqual(a: readonly Point[] | undefined, b: readonly Point[] | undefined): boolean {
  if (a === b) return true
  if (a === undefined || b === undefined || a.length !== b.length) return false
  return a.every((point, index) => {
    const other = b[index]
    return other !== undefined && point.x === other.x && point.y === other.y
  })
}

function ringsEqual(
  a: readonly (readonly Point[])[] | undefined,
  b: readonly (readonly Point[])[] | undefined,
): boolean {
  if (a === b) return true
  if (a === undefined || b === undefined || a.length !== b.length) return false
  return a.every((ring, index) => pointsEqual(ring, b[index]))
}

function regionsEqual(a: readonly PlanRegion[], b: readonly PlanRegion[]): boolean {
  return (
    a.length === b.length &&
    a.every((region, index) => {
      const other = b[index]
      return (
        other !== undefined &&
        pointsEqual(region.outline, other.outline) &&
        ringsEqual(region.holes, other.holes)
      )
    })
  )
}

function cutsEqual(a: RoomCut | undefined, b: RoomCut | undefined): boolean {
  if (a === b) return true
  if (a === undefined || b === undefined) return false
  return (
    regionsEqual(a.plan, b.plan) &&
    regionsEqual(a.clear, b.clear) &&
    regionsEqual(a.outer, b.outer) &&
    regionsEqual(a.ceiling, b.ceiling)
  )
}

function verticalMeasuresEqual(a: RoomSceneNode, b: RoomSceneNode): boolean {
  return a.ceilingHeight === b.ceilingHeight && a.slabThickness === b.slabThickness
}

function edgesEqual(
  a: readonly PlanEdge[] | undefined,
  b: readonly PlanEdge[] | undefined,
): boolean {
  const endsOf = ({ from, to }: PlanEdge) => [from, to]
  return ringsEqual(a?.map(endsOf), b?.map(endsOf))
}

function wallFacesEqual(
  a: readonly OutlineWallFace[] | undefined,
  b: readonly OutlineWallFace[] | undefined,
): boolean {
  if (a === b) return true
  return (
    edgesEqual(a, b) &&
    a?.every(({ wallId, side }, index) => {
      const other = b?.[index]
      return wallId === other?.wallId && side === other.side
    }) === true
  )
}

function outlinesEqual(a: RoomSceneNode, b: RoomSceneNode): boolean {
  return (
    pointsEqual(a.polygon, b.polygon) &&
    pointsEqual(a.clearPolygon, b.clearPolygon) &&
    pointsEqual(a.outerPolygon, b.outerPolygon) &&
    ringsEqual(a.holes, b.holes) &&
    ringsEqual(a.clearHoles, b.clearHoles) &&
    edgesEqual(a.sharedSides, b.sharedSides) &&
    edgesEqual(a.sidesOverCeiling, b.sidesOverCeiling) &&
    wallFacesEqual(a.outerWallFaces, b.outerWallFaces)
  )
}

export function roomSceneNodeEqual(a: RoomSceneNode, b: RoomSceneNode): boolean {
  return (
    a.id === b.id &&
    a.area === b.area &&
    a.name === b.name &&
    verticalMeasuresEqual(a, b) &&
    a.openToSky === b.openToSky &&
    outlinesEqual(a, b) &&
    cutsEqual(a.cut, b.cut)
  )
}
