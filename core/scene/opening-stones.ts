import { surfaceKey } from '../model/paint'
import type { Project } from '../model/types'
import { outdoorFaceDrawList } from '../paint/outdoor-face-surfaces'
import { surfaceDrawnAs } from '../paint/surface-drawn-as'
import { builtinCladdingPatterns, type CladdingMaterial } from '../registries/claddings'
import { getEntry } from '../registries/registry'
import { openingStoneBoxes, type OpeningStone, type OpeningStoneSite } from './opening-stone-boxes'
import { openingStoneChoice, type OpeningStoneChoice } from './opening-stone-choice'
import { outdoorFaceAt, outdoorFaces, type OutdoorFace } from './outdoor-faces'
import { roofOverStones } from './roof-over-stones'
import type { OpeningSceneNode, SceneGraph, WallSceneNode } from './scene-graph'
import { heightBelowWallTop, wallTopOf } from './wall-height'
import { rawWallId } from './wall-id'
import { distanceAlongWall } from './wall-room-sides'
import { insideOfOpening } from './opening-room-side'

/** What the stones of one story are found from. */
export interface OpeningStoneInput {
  readonly floorId: string
  readonly walls: readonly WallSceneNode[]
  readonly openings: readonly OpeningSceneNode[]
  readonly faces: readonly OutdoorFace[]
  readonly paint: Project['paint']
}

/** The sill and lintel of one opening that has an outdoor face at its center. */
export interface OpeningStoneState {
  /** The side of the host wall that takes the stones. */
  readonly side: 'left' | 'right'
  /** Whether that face draws a brick or stone cladding. */
  readonly masonry: boolean
  readonly choice: OpeningStoneChoice
  readonly stones: readonly OpeningStone[]
}

/** Whether a cladding of this material makes the sill and the lintel stone (ADR-0296, decision 12). */
export function isMasonryMaterial(material: CladdingMaterial): boolean {
  return material === 'brick' || material === 'stone'
}

/** Whether an outdoor face draws a brick or stone cladding. */
function drawsMasonry(
  { wallId, side }: OutdoorFace,
  { paint, floorId }: OpeningStoneInput,
): boolean {
  const drawnAs = surfaceDrawnAs(paint, outdoorFaceDrawList(wallId, side, floorId))
  const treatment = paint?.[surfaceKey(drawnAs)]
  if (treatment?.kind !== 'pattern') return false
  const cladding = getEntry(builtinCladdingPatterns, treatment.patternId)
  return cladding !== undefined && isMasonryMaterial(cladding.material)
}

/**
 * The outdoor face at the center of an opening, which is the `place` on its host wall. Where both
 * sides stand in the weather, it is the one away from the room, or from the side the opening faces.
 */
function outdoorFaceOf(
  node: OpeningSceneNode,
  place: { wallId: string; alongMm: number },
  faces: readonly OutdoorFace[],
): OutdoorFace | undefined {
  const faceOn = (side: OutdoorFace['side']): OutdoorFace | undefined =>
    outdoorFaceAt(faces, { ...place, side })
  const inside = insideOfOpening(node)
  return inside === 'positive'
    ? (faceOn('right') ?? faceOn('left'))
    : (faceOn('left') ?? faceOn('right'))
}

/** Whether the wall draws a part of the opening, and does not end below it. */
function isDrawnInWall(node: OpeningSceneNode): boolean {
  return heightBelowWallTop(node) > 0
}

function stoneSite(
  node: OpeningSceneNode,
  { wall, face, alongMm }: { wall: WallSceneNode; face: OutdoorFace; alongMm: number },
  openings: readonly OpeningSceneNode[],
): OpeningStoneSite {
  const roofOver = roofOverStones(node, wall)
  return {
    side: face.side,
    reach: { min: face.fromMm - alongMm, max: face.toMm - alongMm },
    topMm: wallTopOf(node),
    ...(roofOver && { roofOver }),
    neighbors: openings.filter(
      (other) =>
        other.id !== node.id && other.hostWallId === node.hostWallId && isDrawnInWall(other),
    ),
  }
}

function openingStoneState(
  node: OpeningSceneNode,
  input: OpeningStoneInput,
): OpeningStoneState | undefined {
  const wall = input.walls.find((candidate) => rawWallId(candidate) === node.hostWallId)
  if (wall === undefined) return undefined
  const alongMm = distanceAlongWall(wall, node.center)
  const face = outdoorFaceOf(node, { wallId: rawWallId(wall), alongMm }, input.faces)
  if (face === undefined) return undefined

  const masonry = drawsMasonry(face, input)
  const choice = openingStoneChoice(node, masonry)
  const stones = isDrawnInWall(node)
    ? openingStoneBoxes(node, choice, stoneSite(node, { wall, face, alongMm }, input.openings))
    : []
  return { side: face.side, masonry, choice, stones }
}

/**
 * The state of every opening of a story that has an outdoor face at its center, by the id of
 * the opening node. An opening with no such face has no entry.
 */
export function openingStoneStates(
  input: OpeningStoneInput,
): ReadonlyMap<string, OpeningStoneState> {
  return new Map(
    input.openings.flatMap((node): [string, OpeningStoneState][] => {
      const state = openingStoneState(node, input)
      return state === undefined ? [] : [[node.id, state]]
    }),
  )
}

/** The same for every story of a scene graph that has its plan geometry. */
export function openingStoneStatesOfGraph(
  graph: SceneGraph,
  paint: Project['paint'],
): ReadonlyMap<string, OpeningStoneState> {
  return new Map(
    (graph.planGeometry ?? []).flatMap((geometry) => {
      const { floorId } = geometry
      const isOnFloor = (node: { floorId: string }): boolean => node.floorId === floorId
      const states = openingStoneStates({
        floorId,
        walls: graph.walls.filter(isOnFloor),
        openings: graph.openings.filter(isOnFloor),
        faces: outdoorFaces(geometry),
        paint,
      })
      return [...states]
    }),
  )
}
