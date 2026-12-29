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
import { isAreaOn, type AreaSurface } from '../paint/area-surface'
import { isSurfaceOfStory, targetKindForRoom } from '../paint/entity-surface'
import { useAreasShown } from './use-areas-shown'

/** Whether a finish goes to the selected room alone or to every room of its story. */
export type RoomFinishScope = 'room' | 'story'

/** The options of "Applies to": the two scopes, or one area of the walls or the ceiling. */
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
  /** Makes an area of the list the active surface, and keeps the kind of surface. */
  selectArea: (area: SurfaceRef) => void
}

/** The surface of an area that a kind of room surface shows. */
export function areaSurfaceOf(kind: RoomSurfaceKind): AreaSurface {
  return kind === 'room-ceiling' ? 'ceiling' : 'walls'
}

function isAreaOfKind(area: FinishRegion, kind: RoomSurfaceKind): boolean {
  return kind !== 'room-floor' && isAreaOn(area, areaSurfaceOf(kind))
}

/** An area as the active surface, and the kind of surface that it is shown under. */
interface ShownArea {
  surface: SurfaceRef | null
  kind: RoomSurfaceKind
}

/**
 * The kind of surface that the active area is shown under. An area that has just become active from
 * elsewhere, as by a click in the 3D view, is shown under the ceiling when it has a part there,
 * because a click on its part on a wall selects that wall. The kind stays when the area is lost.
 */
function useKindOfArea(active: SurfaceRef | null, area: FinishRegion | undefined) {
  const [shown, setShown] = useState<ShownArea>({ surface: null, kind: 'room-walls' })
  if (area === undefined) return [shown.kind, setShown] as const
  const isKept = shown.surface === active && isAreaOfKind(area, shown.kind)
  const startKind = isAreaOn(area, 'ceiling') ? 'room-ceiling' : 'room-walls'
  const kind = isKept ? shown.kind : startKind
  if (shown.surface !== active || shown.kind !== kind) setShown({ surface: active, kind })
  return [kind, setShown] as const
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

type FinishedRoom = Pick<RoomSceneNode, 'id' | 'floorId' | 'recordId' | 'openToSky'>

/** The kind of surface that the section shows, and the switch of it for an area. */
function useShownKind(room: FinishedRoom, area: FinishRegion | undefined) {
  const active = useActiveSurface()
  const [kindOfArea, showArea] = useKindOfArea(active, area)
  const isRoomArea = active?.kind === 'finish-region' && active.scope === 'room'
  const kind = isRoomArea && room.openToSky !== true ? kindOfArea : targetKindForRoom(active, room)
  return [kind, showArea] as const
}

function surfaceOfRoom(
  room: FinishedRoom,
  scope: RoomFinishScope,
  kind: RoomSurfaceKind,
): SurfaceRef {
  const own = roomSurfaceRef(kind, room)
  return scope === 'room' ? own : storySurfaceOf(own)
}

/**
 * What the Finish section of a room edits. The scope and the kind are read from the active surface.
 * An active area that the room no longer shows gives way to a surface of the room, because "Apply
 * texture" writes to the active surface. A press on the option that is pressed already keeps a chosen
 * area.
 */
export function useRoomFinishTarget(
  room: FinishedRoom,
  regions: readonly FinishRegion[] = [],
): RoomFinishTarget {
  const active = useActiveSurface()
  const surfaceSelection = useSurfaceSelection()
  const area = areaOfSurface(active, room, regions)
  const isOnStory = active !== null && isSurfaceOfStory(active, room.floorId)
  const ownScope: RoomFinishScope = isOnStory ? 'story' : 'room'
  const [kind, showArea] = useShownKind(room, area)
  const hasLostArea = active?.kind === 'finish-region' && area === undefined
  const isOnWhole = !isOnStory && kind !== 'room-floor'
  const [areasShown, showAreaList] = useAreasShown({ area, hasLostArea, isOnWhole })
  const scope = areasShown ? 'area' : ownScope
  const surface = area ? finishRegionRef(area) : surfaceOfRoom(room, ownScope, kind)
  useEffect(() => {
    if (hasLostArea) surfaceSelection.select(surface)
  }, [hasLostArea, surfaceSelection, surface])
  const selectArea = (surfaceOfArea: SurfaceRef, shownKind = kind): void => {
    showArea({ surface: surfaceOfArea, kind: shownKind })
    surfaceSelection.select(surfaceOfArea)
  }
  return {
    scope,
    kind,
    area,
    surface,
    selectScope: (next) => {
      if (area !== undefined && next === scope) return
      showAreaList(next === 'area')
      surfaceSelection.select(surfaceOfRoom(room, next === 'story' ? 'story' : 'room', kind))
    },
    selectKind: (next) => {
      if (area !== undefined && next === kind) return
      if (area && isAreaOfKind(area, next)) selectArea(finishRegionRef(area), next)
      else surfaceSelection.select(surfaceOfRoom(room, ownScope, next))
    },
    selectArea,
  }
}
