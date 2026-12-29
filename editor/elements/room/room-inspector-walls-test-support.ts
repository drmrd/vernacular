// Test-only support for the suites of the walls in the room inspector.
import { act } from '@testing-library/react'
import type { Project } from '../../../core'
import { LEFT_POINT, roomNodeAt } from '../../../core/commands/testing/room-finish-fixtures'
import { elementRefOf } from '../../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../../session/testing'
import { renderInspectorOn } from '../../shell/inspector-test-support'

/** The room that holds the left point of the two room house, or else the first room there is. */
function roomRefOf(project: Project) {
  const rooms = createEditorSession(project).getSceneGraph().rooms
  const id = rooms.length === 1 ? rooms[0]!.id : roomNodeAt(project, LEFT_POINT).id
  return elementRefOf(id)
}

/**
 * The inspector over a live session with one room selected, the left one of the two room house, and
 * the paint target following the selection.
 */
export function renderWithRoomSelected(project: Project) {
  const rendered = renderInspectorOn(project, { followsPaintTarget: true })
  act(() => {
    rendered.selection.select(roomRefOf(project))
  })
  const current = () => rendered.session.getProject()
  return { ...rendered, current }
}
