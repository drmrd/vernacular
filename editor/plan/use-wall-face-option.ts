import { useEffect, useState } from 'react'
import {
  indoorFaceAt,
  roomSurfaceRef,
  surfaceKey,
  type IndoorFace,
  type SurfaceRef,
} from '../../core'
import { useActiveSurface, useSurfaceSelection } from '../../bridge'
import {
  optionOfSide,
  sideOnWall,
  type WallFaceOption,
  type WallFaceOptions,
} from './wall-face-options'

/** An option of the "Wall face" switch with the surface that its controls edit. */
interface WallFaceTarget {
  option: WallFaceOption
  surface: SurfaceRef
}

export interface ShownWallFace extends WallFaceTarget {
  /** Makes a surface active, and remembers the side of the wall it was chosen on. */
  select: (surface: SurfaceRef, side: 'left' | 'right') => void
}

/** The stretch of an option toward the room whose walls a surface is. */
function stretchToward(
  surface: SurfaceRef | null,
  option: WallFaceOption | undefined,
): IndoorFace | undefined {
  if (surface?.kind !== 'room-walls') return undefined
  return option?.stretches?.find(({ room }) => room.id === surface.roomId)
}

function isOptionOf(active: SurfaceRef, option: WallFaceOption): boolean {
  if (active.kind === 'story-exterior') return option.outdoor?.floorId === active.floorId
  if (active.kind === 'room-walls') return stretchToward(active, option) !== undefined
  return option.value === surfaceKey(active)
}

/** The option of the active surface. The surface of a story fits each Outside option, and the walls
 *  of a room fit both letters of a wall that stands free in it, so the last side decides, or else the
 *  first one. */
function activeTarget(
  active: SurfaceRef | null,
  options: WallFaceOptions,
  lastSide: 'left' | 'right' | undefined,
): WallFaceTarget | undefined {
  if (active === null) return undefined
  const fitting = options.filter((option) => isOptionOf(active, option))
  const option = optionOfSide(fitting, lastSide) ?? fitting[0]
  return option && { option, surface: active }
}

/** The walls of the room that is now along the middle of a stretch. */
function roomWallsAlong(
  { wallId, side, fromMm, toMm }: IndoorFace,
  options: WallFaceOptions,
): WallFaceTarget | undefined {
  const alongMm = (fromMm + toMm) / 2
  const [target] = options.flatMap((option) => {
    const stretch = indoorFaceAt(option.stretches ?? [], { wallId, side, alongMm })
    return stretch ? [{ option, surface: roomSurfaceRef('room-walls', stretch.room) }] : []
  })
  return target
}

/**
 * The stretch of this wall whose room walls were active and are now along no stretch. A room gets
 * another id when its record comes or goes, as with its first finish.
 */
function useLostStretch(
  wallId: string,
  active: SurfaceRef | null,
  held: WallFaceTarget | undefined,
): IndoorFace | undefined {
  const heldStretch = stretchToward(active, held?.option)
  const [lastStretch, setLastStretch] = useState(heldStretch)
  if (heldStretch !== undefined && heldStretch !== lastStretch) setLastStretch(heldStretch)
  const wasActive =
    active?.kind === 'room-walls' &&
    lastStretch?.wallId === wallId &&
    lastStretch.room.id === active.roomId
  return held === undefined && wasActive ? lastStretch : undefined
}

/** The side of the wall to remember while the active surface is no face of it. The walls of a room are
 *  chosen on the side shown for them, and any other surface says nothing about the side. */
function sideToRemember(
  active: SurfaceRef | null,
  shown: WallFaceOption,
  lastSide: 'left' | 'right' | undefined,
): 'left' | 'right' {
  return active?.kind === 'room-walls' ? shown.side : (lastSide ?? shown.side)
}

/** What to show when no option holds the active surface: the walls of the same room, else the option
 *  of a side, else the first. */
function targetWithoutOption(
  options: WallFaceOptions,
  side: 'left' | 'right' | undefined,
  lostStretch: IndoorFace | undefined,
): WallFaceTarget {
  const option = optionOfSide(options, side) ?? options[0]
  const sameRoom = lostStretch && roomWallsAlong(lostStretch, options)
  return sameRoom ?? { option, surface: option.surface }
}

/**
 * The option the section shows and the surface it edits: those of the active surface, else the
 * option that the side of that surface has, else the first. A story has no side of its own, so it
 * keeps to the side that was active or chosen last, or else to the side shown first. An active face
 * of this wall or an active story that has no option now, as after an undo that opened its room,
 * gives way to the shown one, because "Apply texture" writes to the active surface. The walls of a
 * room do too, and they stay the target when their room only got another id.
 */
export function useWallFaceOption(wallId: string, options: WallFaceOptions): ShownWallFace {
  const active = useActiveSurface()
  const surfaceSelection = useSurfaceSelection()
  const activeSide = sideOnWall(active, wallId)
  const [lastSide, setLastSide] = useState(activeSide)

  const held = activeTarget(active, options, lastSide)
  const lostStretch = useLostStretch(wallId, active, held)
  const keepsLastSide = active?.kind === 'story-exterior' || lostStretch !== undefined
  const { option, surface } =
    held ?? targetWithoutOption(options, keepsLastSide ? lastSide : activeSide, lostStretch)
  const nextSide = activeSide ?? sideToRemember(active, option, lastSide)
  if (nextSide !== lastSide) setLastSide(nextSide)

  const hasLostOption = held === undefined && (activeSide !== undefined || keepsLastSide)
  useEffect(() => {
    if (hasLostOption) surfaceSelection.select(surface)
  }, [hasLostOption, surfaceSelection, surface])

  return {
    option,
    surface,
    select: (chosen, side) => {
      setLastSide(side)
      surfaceSelection.select(chosen)
    },
  }
}
