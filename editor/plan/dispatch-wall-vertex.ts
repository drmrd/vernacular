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
    // A command that changes nothing would still record an undo step and discard redo.
    if (uncoveredParts(walls, command.params.wall).length > 0) {
      session.dispatch(command)
      dispatched = true
    }
  }
  return { ...result, note, dispatched }
}
