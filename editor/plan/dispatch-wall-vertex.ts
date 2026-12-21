import { drawnWallNote, uncoveredParts, type Point } from '../../core'
import type { EditorSession } from '../../bridge'
import { advanceWallTool, type WallToolResult, type WallToolState } from './wall-tool'

export function dispatchWallVertex(
  { session, toolState }: { session: EditorSession; toolState: WallToolState },
  point: Point,
  floorId: string,
): WallToolResult & { note: string | undefined; dispatched: boolean } {
  const result = advanceWallTool(toolState, point, floorId)
  let note: string | undefined
  let dispatched = false
  for (const command of result.commands ?? []) {
    const floor = session.getProject().floors.find((floor) => floor.id === floorId)
    // The new wall would count as overlap if we read the floor after dispatch.
    const walls = floor?.walls ?? []
    note = drawnWallNote(walls, command.params.wall)
    if (uncoveredParts(walls, command.params.wall).length > 0) {
      // Backspace takes back a wall only for a corner that added one.
      if (session.dispatch(command).status === 'applied') dispatched = true
    }
  }
  return { ...result, note, dispatched }
}
