import { outdoorFaceAt, wallFaceAt, type RoomSurfaceRef, type SurfaceRef } from '../../core'
import type { StoryOutdoorFaces } from './wall-face-finish'
import type { FacePlace } from './wall-face-strips'

/** Whether a mark runs along a place on a side of a wall. */
export type FaceMark = (place: FacePlace) => boolean

/** The kinds of surface that {@link markOf} can mark while active. */
export const MARKED_KINDS: ReadonlySet<SurfaceRef['kind']> = new Set([
  'wall-face',
  'story-exterior',
  'room-walls',
  'story-walls',
])

/**
 * The places that a brass mark runs along for a surface. Null when the surface marks no strip.
 *
 * An active whole side has the centerline of its wall in place of a strip. A highlighted story or
 * room marks nothing, because the heavy mark is for one face.
 */
export function markOf(
  surface: SurfaceRef | null | undefined,
  outdoor: StoryOutdoorFaces | null,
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
    default:
      return null
  }
}

function markOfSide(
  surface: Extract<SurfaceRef, { kind: 'wall-face' }>,
  outdoor: StoryOutdoorFaces | null,
  role: 'active' | 'highlighted',
): FaceMark | null {
  const isOnSide: FaceMark = ({ wallId, side }) =>
    wallId === surface.wallId && side === surface.side
  if (surface.region !== undefined) {
    return outdoor && ((place) => isOnSide(place) && isOutdoors(outdoor, place))
  }
  if (role === 'active') return null
  return (place) => isOnSide(place) && !(outdoor && isOutdoors(outdoor, place))
}

function markOfStory(floorId: string, outdoor: StoryOutdoorFaces | null): FaceMark | null {
  return outdoor?.floorId === floorId ? (place) => isOutdoors(outdoor, place) : null
}

/** The stretches toward one room, or toward every room of a story. */
function markOfRoomWalls(
  surface: RoomSurfaceRef | Extract<SurfaceRef, { kind: 'story-walls' }>,
  story: StoryOutdoorFaces | null,
): FaceMark | null {
  if (story?.floorId !== surface.floorId) return null
  const indoor = story.indoor ?? []
  return (place) => {
    const room = wallFaceAt(indoor, place)?.room
    return 'roomId' in surface ? room?.id === surface.roomId : room !== undefined
  }
}

function isOutdoors({ faces }: StoryOutdoorFaces, place: FacePlace): boolean {
  return outdoorFaceAt(faces, place) !== undefined
}
