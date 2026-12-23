import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { EditorSessionProvider, type EditorSession } from '../../bridge'
import {
  addFloor,
  addWall,
  createEmptyProject,
  translateElements,
  type ElementRef,
  type Point,
  type ProjectCommand,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import { useLiveEdit } from './use-live-edit'

export const WALL_START: Point = { x: 0, y: 0 }
const WALL_END: Point = { x: 4000, y: 0 }

/** An invented project with one floor and one wall, in a session that has no step to undo. */
function sessionWithOneWall() {
  const project = createEmptyProject({
    name: 'Cottage',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const setUp = createEditorSession(project)
  const floor = addFloor('Ground')
  const wall = addWall(floor.params.floor.id, WALL_START, WALL_END)
  setUp.dispatch(floor)
  setUp.dispatch(wall)
  const wallRef: ElementRef = { kind: 'wall', id: wall.params.wall.id }
  return {
    session: createEditorSession(setUp.getProject()),
    floorId: floor.params.floor.id,
    wallRef,
  }
}

export function wallStart(project: ReturnType<EditorSession['getProject']>): Point {
  return project.floors[0]!.walls[0]!.start
}

/** Runs a step that React should see, and returns its result, which `act` itself does not. */
function inAct<Result>(step: () => Result): Result {
  let result: Result | undefined
  act(() => {
    result = step()
  })
  return result as Result
}

/** The live edit of one field owner, on the session of the invented project. */
export function renderLiveEdit() {
  const { session, floorId, wallRef } = sessionWithOneWall()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EditorSessionProvider session={session}>{children}</EditorSessionProvider>
  )
  const view = renderHook(() => useLiveEdit(), { wrapper })
  // A typed value states where the wall stands against where it stood before the edit.
  const moveBy = (x: number): ProjectCommand => translateElements([wallRef], { x, y: 0 })
  const apply = (command: ProjectCommand) => inAct(() => view.result.current.apply(command))
  const commit = () => inAct(() => view.result.current.commit())
  const cancel = () => inAct(() => view.result.current.cancel())
  return { session, floorId, view, moveBy, apply, commit, cancel }
}
