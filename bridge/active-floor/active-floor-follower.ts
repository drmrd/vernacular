import { floorAbove, floorBelow, type Floor } from '../../core'
import type { EditorSession } from '../../session'
import type { ActiveFloorStore } from './active-floor-store'

/**
 * The floor to show in place of a removed one: the highest at or below it, else the lowest above
 * it. The first in the list wins a tie.
 */
function floorInPlaceOf(removed: Floor, floors: readonly Floor[]): Floor | undefined {
  return (
    floors.find((floor) => floor.elevation === removed.elevation) ??
    floorBelow(floors, removed) ??
    floorAbove(floors, removed)
  )
}

/**
 * Keeps the active floor on a floor that exists, after a dispatch, an undo, or a redo. `onMoved`
 * hears of the floor shown in place of a removed one. Returns the unsubscribe function.
 */
export function followActiveFloor(
  session: EditorSession,
  store: ActiveFloorStore,
  onMoved?: (floor: Floor) => void,
): () => void {
  // The removed floor's elevation is needed, so the floors before the change are remembered.
  let previous: readonly Floor[] = session.getProject().floors
  return session.subscribe(() => {
    const before = previous
    const { floors } = session.getProject()
    previous = floors
    const activeId = store.getActiveFloorId()
    if (floors.some((floor) => floor.id === activeId)) return
    const removed = before.find((floor) => floor.id === activeId)
    if (removed === undefined) {
      if (before.length === 0) store.setActiveFloorId(floors[0]?.id ?? null)
      return
    }
    const next = floorInPlaceOf(removed, floors)
    store.setActiveFloorId(next?.id ?? null)
    if (next !== undefined) onMoved?.(next)
  })
}
