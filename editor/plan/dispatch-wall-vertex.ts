import { drawnWallNote, uncoveredParts, type HistoryEntry, type Point } from '../../core'
import type { EditorSession } from '../../bridge'
import type { AddedWall } from './wall-run-record'
import { advanceWallTool, type WallToolResult, type WallToolState } from './wall-tool'

type WallCommand = NonNullable<WallToolResult['commands']>[number]

export function dispatchWallVertex(
  { session, toolState }: { session: EditorSession; toolState: WallToolState },
  point: Point,
  floorId: string,
): WallToolResult & { note: string | undefined; added: AddedWall<HistoryEntry> | undefined } {
  const result = advanceWallTool(toolState, point, floorId)
  let note: string | undefined
  let added: AddedWall<HistoryEntry> | undefined
  for (const command of result.commands ?? []) {
    const floor = session.getProject().floors.find((floor) => floor.id === floorId)
    // The new wall would count as overlap if we read the floor after dispatch.
    const walls = floor?.walls ?? []
    note = drawnWallNote(walls, command.params.wall)
    if (uncoveredParts(walls, command.params.wall).length > 0) {
      // Backspace takes back a wall only for a corner that added one.
      if (session.dispatch(command).status === 'applied') added = addedBy(session, command)
    }
  }
  return { ...result, note, added }
}

/** A subscriber can record a step of its own during the dispatch, and the run must not take that. */
function addedBy(session: EditorSession, command: WallCommand): AddedWall<HistoryEntry> {
  const step = session.standingStep()
  // The first part of a wall that is stored in parts keeps the id of the command.
  return {
    id: command.params.wall.id,
    step: step?.commands.includes(command) ? step : undefined,
  }
}
