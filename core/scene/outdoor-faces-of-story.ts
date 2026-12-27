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
