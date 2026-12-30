import { useEffect, useState } from 'react'
import {
  finishRegionRef,
  indoorFaceAt,
  roomSurfaceRef,
  surfaceKey,
  type FinishRegion,
  type IndoorFace,
  type SurfaceRef,
} from '../../core'
import { useActiveSurface, useSurfaceSelection } from '../../bridge'
import { useAreaOnWall } from './use-area-on-wall'
import { useAreasShown } from './use-areas-shown'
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
  /** The area that is the surface. */
  area: FinishRegion | undefined
  /** Whether "An area" is chosen, with an area or without one. */
  areasShown: boolean
  /** The stretch toward the room that the controls stand for. Absent on a side with no room. */
  stretch: IndoorFace | undefined
  /** Makes a surface active, and remembers the side of the wall it was chosen on. */
  select: (surface: SurfaceRef, side: 'left' | 'right') => void
  /** Chooses "An area" on a side, with the surface that the areas lie on as the active one. */
  selectAreas: (whole: SurfaceRef, side: 'left' | 'right') => void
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

/** The stretch of an option that is now along the middle of an earlier stretch. */
function stretchNowAlong(
  { wallId, side, fromMm, toMm }: IndoorFace,
  option: WallFaceOption,
): IndoorFace | undefined {
  return indoorFaceAt(option.stretches ?? [], { wallId, side, alongMm: (fromMm + toMm) / 2 })
}

/** The walls of the room that is now along the middle of a stretch. */
function roomWallsAlong(earlier: IndoorFace, options: WallFaceOptions): WallFaceTarget | undefined {
  const [target] = options.flatMap((option) => {
    const stretch = stretchNowAlong(earlier, option)
    return stretch ? [{ option, surface: roomSurfaceRef('room-walls', stretch.room) }] : []
  })
  return target
}

/** The stretch whose room walls are active, or else were active last, also on another wall. */
function useLastStretch(heldStretch: IndoorFace | undefined): IndoorFace | undefined {
  const [lastStretch, setLastStretch] = useState(heldStretch)
  if (heldStretch !== undefined && heldStretch !== lastStretch) setLastStretch(heldStretch)
  return lastStretch
}

/**
 * The last stretch while the walls of its room are the active surface and it is on this wall. The
 * room itself can be gone, as after its partition was removed; a room that only gets another id is
 * followed by the surface selection.
 */
function stretchOfActiveRoom(
  wallId: string,
  active: SurfaceRef | null,
  lastStretch: IndoorFace | undefined,
): IndoorFace | undefined {
  const isActive =
    active?.kind === 'room-walls' &&
    lastStretch?.wallId === wallId &&
    lastStretch.room.id === active.roomId
  return isActive ? lastStretch : undefined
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
  activeStretch: IndoorFace | undefined,
): WallFaceTarget {
  const option = optionOfSide(options, side) ?? options[0]
  const sameRoom = activeStretch && roomWallsAlong(activeStretch, options)
  return sameRoom ?? { option, surface: option.surface }
}

/** The stretch toward the room whose walls are shown, else the one now along the last stretch, so
 *  that a visit to the whole side keeps the room, else the first one of the side. */
function shownStretch(
  { option, surface }: WallFaceTarget,
  lastStretch: IndoorFace | undefined,
): IndoorFace | undefined {
  return (
    stretchToward(surface, option) ??
    (lastStretch && stretchNowAlong(lastStretch, option)) ??
    option.stretches?.[0]
  )
}

/** Whether the active surface was one of this wall and has no option now. */
function hasLostOption(
  held: WallFaceTarget | undefined,
  activeSide: 'left' | 'right' | undefined,
  keepsLastSide: boolean,
): boolean {
  return held === undefined && (activeSide !== undefined || keepsLastSide)
}

/** Whether areas lie on a surface as a whole. */
function holdsAreas({ kind }: SurfaceRef): boolean {
  return kind === 'room-walls' || kind === 'story-exterior'
}

/**
 * The option the section shows and the surface it edits: those of the active surface, else the
 * option that the side of that surface has, else the first. A story has no side of its own, so it
 * keeps to the side that was active or chosen last, or else to the side shown first. An active face
 * of this wall or an active story that has no option now, as after an undo that opened its room,
 * gives way to the shown one, because "Apply texture" writes to the active surface. The walls of a
 * room do too, and the room now along the same stretch takes their place. An active area is on the
 * side of the room or the story that it lies on, and that whole takes the place of an area that is
 * gone or that is only on the ceiling.
 */
export function useWallFaceOption(
  wallId: string,
  options: WallFaceOptions,
  regions: readonly FinishRegion[],
): ShownWallFace {
  const activeInStore = useActiveSurface()
  const { area, whole: active, hasLostArea } = useAreaOnWall(activeInStore, options, regions)
  const surfaceSelection = useSurfaceSelection()
  const activeSide = sideOnWall(active, wallId)
  const [lastSide, setLastSide] = useState(activeSide)

  const held = activeTarget(active, options, lastSide)
  const lastStretch = useLastStretch(stretchToward(active, held?.option))
  const activeStretch = stretchOfActiveRoom(wallId, active, lastStretch)
  const keepsLastSide = active?.kind === 'story-exterior' || activeStretch !== undefined
  const { option, surface } =
    held ?? targetWithoutOption(options, keepsLastSide ? lastSide : activeSide, activeStretch)
  const nextSide = activeSide ?? sideToRemember(active, option, lastSide)
  if (nextSide !== lastSide) setLastSide(nextSide)

  const isOnWhole = holdsAreas(surface)
  const [areasShown, showAreaList] = useAreasShown({ area, hasLostArea, isOnWhole })
  const hasLostSurface = hasLostArea || hasLostOption(held, activeSide, keepsLastSide)
  useEffect(() => {
    // The selection of this wall can have changed the target already, since this render.
    const isStillActive = surfaceSelection.getActiveSurface() === activeInStore
    if (hasLostSurface && isStillActive) surfaceSelection.select(surface)
  }, [hasLostSurface, surfaceSelection, activeInStore, surface])

  const selectWith = (isAreaList: boolean) => (chosen: SurfaceRef, side: 'left' | 'right') => {
    setLastSide(side)
    showAreaList(isAreaList)
    surfaceSelection.select(chosen)
  }
  return {
    option,
    surface: area ? finishRegionRef(area) : surface,
    area,
    areasShown,
    stretch: shownStretch({ option, surface }, lastStretch),
    select: selectWith(false),
    selectAreas: selectWith(true),
  }
}
