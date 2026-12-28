import {
  isRoomSurface,
  roomAfterChange,
  roomElementOf,
  roomSurfaceRef,
  type RoomSurfaceRef,
  type SceneGraph,
} from '../../core'
import type { EditorSession } from '../../session'
import type { SurfaceSelectionStore } from './surface-selection-store'

/** The surface under the new id of its room. Undefined when the room keeps its id or is gone. */
function surfaceAfterChange(
  before: SceneGraph,
  after: SceneGraph,
  surface: RoomSurfaceRef,
): RoomSurfaceRef | undefined {
  if (after.rooms.some(({ id }) => id === surface.roomId)) return undefined
  const moved = roomAfterChange(before, after, roomElementOf(surface.roomId))
  const room = after.rooms.find(({ element }) => element.id === moved?.id)
  return room && roomSurfaceRef(surface.kind, room)
}

/**
 * Keeps the floor, the ceiling, or the walls of a room active when the id of the room changes,
 * also when no room is selected. The first finish of a room makes its record, which changes the
 * id; an undo changes it back. Returns the unsubscribe function.
 */
export function followActiveRoomSurface(
  session: EditorSession,
  surfaces: SurfaceSelectionStore,
): () => void {
  let active: { surface: RoomSurfaceRef; graph: SceneGraph } | undefined
  // Only a surface of a room needs the scene graph as it was before the next change.
  const remember = (): void => {
    const surface = surfaces.getActiveSurface()
    active =
      surface !== null && isRoomSurface(surface)
        ? { surface, graph: session.getSceneGraph() }
        : undefined
  }
  remember()
  const stopRemembering = surfaces.subscribe(remember)
  const stopFollowing = session.subscribe(() => {
    if (active === undefined) return
    const followed = surfaceAfterChange(active.graph, session.getSceneGraph(), active.surface)
    if (followed !== undefined) surfaces.select(followed)
    remember()
  })
  return () => {
    stopRemembering()
    stopFollowing()
  }
}
