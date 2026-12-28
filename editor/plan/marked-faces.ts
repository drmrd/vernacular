import { outdoorFaceAt, wallFaceAt, type RoomSurfaceRef, type SurfaceRef } from '../../core'
import type { StoryOutdoorFaces } from './wall-face-finish'
import type { FacePlace } from './wall-face-strips'

/** Whether a mark runs along a place on a side of a wall. */
export type FaceMark = (place: FacePlace) => boolean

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
  if (surface?.kind === 'story-exterior') {
    return role === 'active' ? markOfStory(surface.floorId, outdoor) : null
  }
  if (surface?.kind === 'room-walls' || surface?.kind === 'story-walls') {
    return role === 'active' ? markOfRoomWalls(surface, outdoor) : null
  }
  if (surface?.kind !== 'wall-face') return null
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
  outdoor: StoryOutdoorFaces | null,
): FaceMark {
  const indoor = outdoor?.indoor ?? []
  return (place) => {
    const room = wallFaceAt(indoor, place)?.room
    return 'roomId' in surface ? room?.id === surface.roomId : room?.floorId === surface.floorId
  }
}

function isOutdoors({ faces }: StoryOutdoorFaces, place: FacePlace): boolean {
  return outdoorFaceAt(faces, place) !== undefined
}
