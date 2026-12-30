import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { outdoorFaces, type OutdoorFace } from './outdoor-faces'
import type { SceneGraph } from './scene-graph'

/** The outdoor faces of one story; none when the graph has no plan geometry for it. */
export function outdoorFacesOfStory(
  graph: Pick<SceneGraph, 'planGeometry'>,
  floorId: string,
): readonly OutdoorFace[] {
  const geometry = graph.planGeometry?.find((candidate) => candidate.floorId === floorId)
  return geometry === undefined ? [] : outdoorFaces(geometry)
}

/** The sides of a wall that have an outdoor face, left before right. */
export function outdoorSidesOf(
  faces: readonly OutdoorFace[],
  wallId: string,
): readonly ('left' | 'right')[] {
  return (['left', 'right'] as const).filter((side) =>
    faces.some((face) => face.wallId === wallId && face.side === side),
  )
}

export type OutdoorExtent = 'none' | 'part' | 'whole'

/** One side of a wall, with the length of the wall. */
interface MeasuredWallSide {
  wallId: string
  side: 'left' | 'right'
  lengthMm: number
}

/** How much of one side of a wall of that length stands outdoors. */
export function outdoorExtentOf(
  faces: readonly OutdoorFace[],
  { wallId, side, lengthMm }: MeasuredWallSide,
): OutdoorExtent {
  const facesOfSide = faces
    .filter((face) => face.wallId === wallId && face.side === side)
    .sort((one, other) => one.fromMm - other.fromMm)
  if (facesOfSide.length === 0) return 'none'
  // The faces are in order along the wall, so a gap ends the covered length for good.
  const coveredMm = facesOfSide.reduce(
    (covered, { fromMm, toMm }) => (fromMm - covered < LENGTH_TOLERANCE_MM ? toMm : covered),
    0,
  )
  return lengthMm - coveredMm < LENGTH_TOLERANCE_MM ? 'whole' : 'part'
}
