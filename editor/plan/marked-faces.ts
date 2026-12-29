import {
  finishRegionFaces,
  isSameFace,
  outdoorFaceAt,
  wallFaceAt,
  type RoomSurfaceRef,
  type SurfaceRef,
  type WallFaceId,
} from '../../core'
import type { StoryWallFaces } from './wall-face-finish'
import type { FacePlace, StripChoice } from './wall-face-strips'

/** Whether a mark runs along a place on a side of a wall, and where on the side it can end. */
export type FaceMark = StripChoice

/** The kinds of surface that {@link markOf} can mark while active. */
export const MARKED_KINDS: ReadonlySet<SurfaceRef['kind']> = new Set([
  'wall-face',
  'story-exterior',
  'room-walls',
  'story-walls',
  'finish-region',
])

/**
 * The places that a brass mark runs along for a surface. Null when the surface marks no strip.
 *
 * An active whole side has the centerline of its wall in place of a strip. A highlighted story,
 * room, or finish region marks nothing, because the heavy mark is for one face.
 */
export function markOf(
  surface: SurfaceRef | null | undefined,
  outdoor: StoryWallFaces | null,
  role: 'active' | 'highlighted',
): FaceMark | null {
  switch (surface?.kind) {
    case 'wall-face':
      return markOfSide(surface, outdoor, role)
    case 'story-exterior':
      return role === 'active' ? markOfStory(surface.floorId, outdoor) : null
    case 'room-walls':
    case 'story-walls':
      return role === 'active' ? markOfRoomWalls(surface, outdoor) : null
    case 'finish-region':
      return role === 'active' ? markOfRegion(surface.regionId, outdoor) : null
    default:
      return null
  }
}

function markOfSide(
  surface: Extract<SurfaceRef, { kind: 'wall-face' }>,
  outdoor: StoryWallFaces | null,
  role: 'active' | 'highlighted',
): FaceMark | null {
  const isOnSide: FaceMark = (place) => isSameFace(place, surface)
  if (surface.region !== undefined) {
    return outdoor && ((place) => isOnSide(place) && isOutdoors(outdoor, place))
  }
  if (role === 'active') return null
  const { towardRoom } = surface
  if (towardRoom !== undefined) {
    return (place) => isOnSide(place) && roomAt(outdoor, place)?.id === towardRoom
  }
  return (place) => isOnSide(place) && !(outdoor && isOutdoors(outdoor, place))
}

function markOfStory(floorId: string, outdoor: StoryWallFaces | null): FaceMark | null {
  return outdoor?.floorId === floorId ? (place) => isOutdoors(outdoor, place) : null
}

/** The stretches toward one room, or toward every room of a story. */
function markOfRoomWalls(
  surface: RoomSurfaceRef | Extract<SurfaceRef, { kind: 'story-walls' }>,
  story: StoryWallFaces | null,
): FaceMark | null {
  if (story?.floorId !== surface.floorId) return null
  return (place) => {
    const room = roomAt(story, place)
    return 'roomId' in surface ? room?.id === surface.roomId : room !== undefined
  }
}

/** The room that a place on a side of a wall faces. */
function roomAt(story: StoryWallFaces | null, place: FacePlace) {
  return wallFaceAt(story?.indoor ?? [], place)?.room
}

/** The stretches under the pieces of a finish region, at any height and with a finish or without. */
function markOfRegion(regionId: string, story: StoryWallFaces | null): FaceMark | null {
  if (story?.areas === undefined) return null
  const faces = finishRegionFaces(story.areas.input, regionId)
  const endsBeside = (side: WallFaceId): [number, number][] =>
    faces
      .filter((face) => isSameFace(face, side))
      .flatMap(({ pieces }) => pieces.map((piece) => piece.map(({ x }) => x)))
      .map((alongs) => [Math.min(...alongs), Math.max(...alongs)])
  return Object.assign(
    (place: FacePlace) =>
      endsBeside(place).some(([fromMm, toMm]) => fromMm <= place.alongMm && place.alongMm <= toMm),
    { cutsBeside: (face: WallFaceId) => endsBeside(face).flat() },
  )
}

function isOutdoors({ faces }: StoryWallFaces, place: FacePlace): boolean {
  return outdoorFaceAt(faces, place) !== undefined
}
