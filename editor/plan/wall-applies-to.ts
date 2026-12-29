import { roomSurfaceRef, type IndoorFace, type SurfaceRef } from '../../core'

export interface AppliesToOption {
  id: string
  label: string
  /** The surface that the option makes active. */
  surface: SurfaceRef
}

/** The options of "Applies to" under a letter, in order. A later feature adds to the end. */
export function indoorAppliesToOptions({ wallId, side, room }: IndoorFace): AppliesToOption[] {
  return [
    {
      id: 'room',
      label: 'All walls of the room',
      surface: roomSurfaceRef('room-walls', room),
    },
    { id: 'wall', label: 'This wall', surface: { kind: 'wall-face', wallId, side } },
  ]
}
