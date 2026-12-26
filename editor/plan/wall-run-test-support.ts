import { act, renderHook } from '@testing-library/react'
import {
  addWall,
  createEmptyProject,
  createFloor,
  removeElements,
  type Point,
  type DispatchOutcome,
  type Wall,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import type { EditorSession } from '../../bridge'
import { useWallRun } from './use-wall-run'
import { drawingVertex } from './wall-tool'

export const GROUND = 'ground'

export const A: Point = { x: 0, y: 0 }
export const B: Point = { x: 3000, y: 0 }
export const C: Point = { x: 3000, y: 3000 }
export const D: Point = { x: 6000, y: 3000 }
export const E: Point = { x: 6000, y: 6000 }
/** In line with A and B, beyond B. */
export const X: Point = { x: 6000, y: 0 }
/** Away from every other point. */
export const P: Point = { x: 0, y: 8000 }
export const Q: Point = { x: 3000, y: 8000 }

const NAMED: readonly (readonly [string, Point])[] = [
  ['A', A],
  ['B', B],
  ['C', C],
  ['D', D],
  ['E', E],
  ['X', X],
  ['P', P],
  ['Q', Q],
]

function nameOf(point: Point): string {
  const named = NAMED.find(([, at]) => at.x === point.x && at.y === point.y)
  return named?.[0] ?? `(${point.x}, ${point.y})`
}

const spanOf = (wall: Wall): string => `${nameOf(wall.start)}-${nameOf(wall.end)}`

/** A real session over one empty floor for each id. */
export function sessionWithFloors(floorIds: readonly string[] = [GROUND]): EditorSession {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = floorIds.map((id) => createFloor(id, { id }))
  return createEditorSession(project)
}

/** A real session that shows `dispatch` every command before it applies it. */
export function spiedSession(
  dispatch: (command: unknown) => void,
  floorIds: readonly string[],
): EditorSession {
  const session = sessionWithFloors(floorIds)
  return {
    ...session,
    dispatch: (command) => {
      dispatch(command)
      return session.dispatch(command)
    },
  }
}

/** Presses a key the given number of times and gives the answer of the last press. */
function lastAnswer<T>(times: number, press: () => T): T | undefined {
  const answers: T[] = []
  for (let count = 0; count < times; count += 1) act(() => void answers.push(press()))
  return answers.at(-1)
}

/** Mounts the wall run alone on a real session, and names walls and corners by their points. */
export function mountWallRun() {
  const session = sessionWithFloors()
  const { result } = renderHook(() =>
    useWallRun({ session, tool: 'draw-wall', activeFloorId: GROUND }),
  )
  const floorWalls = () => session.getProject().floors[0]!.walls
  return {
    session,
    click(...points: Point[]): void {
      for (const point of points) act(() => void result.current.placeCorner(point))
    },
    backspace: (times = 1) => lastAnswer(times, () => result.current.stepBack()),
    undo(times = 1): void {
      for (let count = 0; count < times; count += 1) act(() => void session.undo())
    },
    redo(): DispatchOutcome | undefined {
      let outcome: DispatchOutcome | undefined
      act(() => {
        outcome = session.redo()
      })
      return outcome
    },
    addWall(start: Point, end: Point): void {
      act(() => void session.dispatch(addWall(GROUND, start, end)))
    },
    removeWall(span: string): void {
      const wall = floorWalls().find((candidate) => spanOf(candidate) === span)
      if (wall === undefined) throw new Error(`expected a wall ${span}`)
      act(() => void session.dispatch(removeElements([{ kind: 'wall', id: wall.id }])))
    },
    walls: () => floorWalls().map(spanOf),
    /** The corner the rubber band starts at, or undefined with the run at rest. */
    standsAt(): string | undefined {
      const corner = drawingVertex(result.current.state)
      return corner === undefined ? undefined : nameOf(corner)
    },
  }
}
