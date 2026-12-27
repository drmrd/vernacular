import { outdoorFaceAt, type SurfaceRef } from '../../core'
import type { StoryOutdoorFaces } from './wall-face-finish'
import type { FacePlace } from './wall-face-strips'

/** Whether a mark runs along a place on a side of a wall. */
export type FaceMark = (place: FacePlace) => boolean

/**
 * The places that a brass mark runs along for a surface. Null when the surface marks no strip.
 *
 * An active whole side has the centerline of its wall in place of a strip. A story is never
 * highlighted, because the pointer and the inspector always name one face.
 */
export function markOf(
  surface: SurfaceRef | null | undefined,
  outdoor: StoryOutdoorFaces | null,
  role: 'active' | 'highlighted',
): FaceMark | null {
  if (surface?.kind === 'story-exterior') {
    return role === 'active' ? markOfStory(surface.floorId, outdoor) : null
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

function isOutdoors({ faces }: StoryOutdoorFaces, place: FacePlace): boolean {
  return outdoorFaceAt(faces, place) !== undefined
}
