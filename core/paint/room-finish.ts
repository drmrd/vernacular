import {
  isRoomSurface,
  storySurfaceOf,
  surfaceKey,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../model/paint'

export type PaintMap = Readonly<Record<string, SurfaceTreatment>>

/** The key of the paint entry a surface shows, whether or not the map holds that entry. */
export function shownSurfaceKey(paint: PaintMap | undefined, ref: SurfaceRef): string {
  if (!isRoomSurface(ref)) {
    return surfaceKey(ref)
  }
  const ownKey = surfaceKey(ref)
  const showsOwn = ref.roomRecordId !== undefined && paint?.[ownKey] !== undefined
  return showsOwn ? ownKey : surfaceKey(storySurfaceOf(ref))
}
