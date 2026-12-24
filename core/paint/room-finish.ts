import {
  isRoomSurface,
  roomSurfaceKey,
  storySurfaceOf,
  surfaceKey,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../model/paint'

export type PaintMap = Readonly<Record<string, SurfaceTreatment>>

/** The key of the paint a surface has of its own, or undefined when it can have none. */
export function ownPaintKey(ref: SurfaceRef): string | undefined {
  // A room without a record has a key only to compare by, and no stored entry is its own.
  if (isRoomSurface(ref) && ref.roomRecordId === undefined) {
    return undefined
  }
  return surfaceKey(ref)
}

/** The key of the paint entry a surface shows, whether or not the map holds that entry. */
export function shownSurfaceKey(paint: PaintMap | undefined, ref: SurfaceRef): string {
  if (!isRoomSurface(ref)) {
    return surfaceKey(ref)
  }
  const ownKey = ownPaintKey(ref)
  const showsOwn = ownKey !== undefined && paint?.[ownKey] !== undefined
  return showsOwn ? ownKey : surfaceKey(storySurfaceOf(ref))
}

/** Whether a floor or ceiling finish names the room record. */
export function roomRecordHasFinish(paint: PaintMap | undefined, recordId: string): boolean {
  return (
    paint?.[roomSurfaceKey('room-floor', recordId)] !== undefined ||
    paint?.[roomSurfaceKey('room-ceiling', recordId)] !== undefined
  )
}
