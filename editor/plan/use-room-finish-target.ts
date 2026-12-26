import {
  roomSurfaceRef,
  storySurfaceOf,
  type RoomSceneNode,
  type RoomSurfaceKind,
  type SurfaceRef,
} from '../../core'
import { useActiveSurface, useSurfaceSelection } from '../../bridge'
import { isSurfaceOfStory, targetKindForRoom } from '../paint/entity-surface'

/** Whether a finish goes to the selected room alone or to every room of its story. */
export type RoomFinishScope = 'room' | 'story'

export interface RoomFinishTarget {
  scope: RoomFinishScope
  kind: RoomSurfaceKind
  /** The surface the section shows and edits. */
  surface: SurfaceRef
  selectScope: (scope: RoomFinishScope) => void
  selectKind: (kind: RoomSurfaceKind) => void
}

/**
 * What the Finish section of a room edits. The scope and the kind are read from the active surface.
 * The surface is built from the room itself, because the active surface can still name the room by an
 * id it had before its record was made or removed.
 */
export function useRoomFinishTarget(
  room: Pick<RoomSceneNode, 'id' | 'floorId' | 'recordId'>,
): RoomFinishTarget {
  const active = useActiveSurface()
  const surfaceSelection = useSurfaceSelection()
  const scope: RoomFinishScope =
    active !== null && isSurfaceOfStory(active, room.floorId) ? 'story' : 'room'
  const kind = targetKindForRoom(active, room)
  const surfaceFor = (nextScope: RoomFinishScope, nextKind: RoomSurfaceKind): SurfaceRef => {
    const own = roomSurfaceRef(nextKind, room)
    return nextScope === 'room' ? own : storySurfaceOf(own)
  }
  return {
    scope,
    kind,
    surface: surfaceFor(scope, kind),
    selectScope: (next) => surfaceSelection.select(surfaceFor(next, kind)),
    selectKind: (next) => surfaceSelection.select(surfaceFor(scope, next)),
  }
}
