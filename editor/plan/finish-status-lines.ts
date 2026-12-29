import type { DrawnIndoorFace, SurfaceRef, SurfaceTreatment } from '../../core'
import { finishesDrawnOnSide, shownIndoorTreatment } from '../paint/shown-indoor-treatment'
import type { StoryCladding } from './outdoor-wall'

export interface SideOnScreen {
  face: Pick<DrawnIndoorFace, 'wallId' | 'side'>
  /** The stretches of the side toward rooms. */
  stretches: readonly DrawnIndoorFace[]
  surface: SurfaceRef
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
}

export interface SideFinish {
  isWholeSide: boolean
  hasOwnFinish: boolean
  /** The finish that the pressed option shows. */
  treatment: SurfaceTreatment | undefined
  /** Whether the side has no finish of its own and its stretches draw different ones. */
  roomsDiffer: boolean
}

export function sideFinishOf({ face, stretches, surface, treatmentFor }: SideOnScreen): SideFinish {
  const isWholeSide = surface.kind === 'wall-face'
  return {
    isWholeSide,
    hasOwnFinish: treatmentFor({ kind: 'wall-face', ...face }) !== undefined,
    treatment: isWholeSide
      ? shownIndoorTreatment(face, stretches, treatmentFor)
      : treatmentFor(surface),
    roomsDiffer: finishesDrawnOnSide(face, stretches, treatmentFor).length > 1,
  }
}

/** What the finish on screen has to do with the rooms along the side. */
export function insideFinishStatus(side: SideOnScreen): string {
  const { isWholeSide, hasOwnFinish, treatment, roomsDiffer } = sideFinishOf(side)
  const roomCount = new Set(side.stretches.map(({ room }) => room.id)).size
  if (!isWholeSide) {
    return [
      ...(hasOwnFinish ? ['This wall keeps its own finish.'] : []),
      ...(roomCount > 1
        ? [
            `This side runs along ${roomCount} rooms. Click the wall inside a room to choose that room.`,
          ]
        : []),
    ].join(' ')
  }
  if (hasOwnFinish) return ''
  if (roomsDiffer) return 'This wall runs along rooms with different finishes.'
  if (treatment === undefined) return ''
  return `This wall shows the finish of its ${roomCount > 1 ? 'rooms' : 'room'}.`
}

/** How many walls of the story keep a cladding of their own, said while the story is chosen. */
export function outsideFinishStatus(surface: SurfaceRef, story: StoryCladding): string {
  const count = story.ownCladdings
  if (surface.kind !== 'story-exterior' || count === 0) return ''
  return count === 1 ? '1 wall has its own cladding.' : `${count} walls have their own cladding.`
}
