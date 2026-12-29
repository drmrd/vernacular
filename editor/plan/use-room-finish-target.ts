import { useEffect, useState } from 'react'
import {
  finishRegionRef,
  roomSurfaceRef,
  storySurfaceOf,
  type FinishRegion,
  type RoomSceneNode,
  type RoomSurfaceKind,
  type SurfaceRef,
} from '../../core'
import { useActiveSurface, useSurfaceSelection } from '../../bridge'
import { isSurfaceOfStory, targetKindForRoom } from '../paint/entity-surface'

/** Whether a finish goes to the selected room alone or to every room of its story. */
export type RoomFinishScope = 'room' | 'story'

/** The options of "Applies to": the two scopes, or one area of the walls of the room. */
export type RoomAppliesTo = RoomFinishScope | 'area'

export interface RoomFinishTarget {
  scope: RoomAppliesTo
  kind: RoomSurfaceKind
  /** The area that is the active surface. */
  area: FinishRegion | undefined
  /** The surface the section shows and edits. */
  surface: SurfaceRef
  selectScope: (scope: RoomAppliesTo) => void
  selectKind: (kind: RoomSurfaceKind) => void
}

/** The area of the room that a surface is. A room that is open to the sky shows none. */
function areaOfSurface(
  surface: SurfaceRef | null,
  { openToSky }: Pick<RoomSceneNode, 'openToSky'>,
  regions: readonly FinishRegion[],
): FinishRegion | undefined {
  if (surface?.kind !== 'finish-region' || openToSky === true) return undefined
  return regions.find(({ id }) => id === surface.regionId)
}

/** Whether "An area" is chosen, and the switch for it. It stays chosen while no area is, as after an
 *  undo that took the area away, until the active surface is no longer that of the walls. */
function useAreasShown(area: FinishRegion | undefined, isOnWallsOfRoom: boolean) {
  const [areasChosen, setAreasChosen] = useState(false)
  const areasShown = area !== undefined || (areasChosen && isOnWallsOfRoom)
  if (areasShown !== areasChosen) setAreasChosen(areasShown)
  return [areasShown, setAreasChosen] as const
}

/**
 * What the Finish section of a room edits. The scope and the kind are read from the active surface.
 * An active area that the room no longer shows gives way to a surface of the room, because "Apply
 * texture" writes to the active surface. For the same reason a press on the option that is pressed
 * already changes nothing: it would take the chosen area away.
 */
export function useRoomFinishTarget(
  room: Pick<RoomSceneNode, 'id' | 'floorId' | 'recordId' | 'openToSky'>,
  regions: readonly FinishRegion[] = [],
): RoomFinishTarget {
  const active = useActiveSurface()
  const surfaceSelection = useSurfaceSelection()
  const area = areaOfSurface(active, room, regions)
  const ownScope: RoomFinishScope =
    active !== null && isSurfaceOfStory(active, room.floorId) ? 'story' : 'room'
  const kind = targetKindForRoom(active, room)
  const [areasShown, setAreasChosen] = useAreasShown(
    area,
    ownScope === 'room' && kind === 'room-walls',
  )
  const surfaceFor = (nextScope: RoomFinishScope, nextKind: RoomSurfaceKind): SurfaceRef => {
    const own = roomSurfaceRef(nextKind, room)
    return nextScope === 'room' ? own : storySurfaceOf(own)
  }
  const scope = areasShown ? 'area' : ownScope
  const surface = area ? finishRegionRef(area) : surfaceFor(ownScope, kind)
  const hasLostArea = active?.kind === 'finish-region' && area === undefined
  useEffect(() => {
    if (hasLostArea) surfaceSelection.select(surface)
  }, [hasLostArea, surfaceSelection, surface])
  return {
    scope,
    kind,
    area,
    surface,
    selectScope: (next) => {
      if (next === scope) return
      setAreasChosen(next === 'area')
      surfaceSelection.select(surfaceFor(next === 'story' ? 'story' : 'room', kind))
    },
    selectKind: (next) => {
      if (next === kind) return
      surfaceSelection.select(surfaceFor(ownScope, next))
    },
  }
}
