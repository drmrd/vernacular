import { act } from '@testing-library/react'
import {
  SET_CHIMNEY,
  createChimney,
  createEmptyProject,
  createFloor,
  type Point,
  type Project,
  type Wall,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  mountRoofTool,
  rectangleWalls,
} from '../elements/roof/roof-tool-test-support'

export const STACK_ID = 'c1'
export const OTHER_STACK_ID = 'c2'
export const OPEN_FLOOR: Point = { x: 2000, y: 3000 }
export const QUARTER_TURN = Math.PI / 2
export const PRECISION = 9

export function stackOf(id: string, position: Point, rotation: number) {
  return createChimney({ id, position, rotation, baseFloorId: GROUND_FLOOR_ID })
}

export interface StoryOptions {
  readonly walls?: Wall[]
  readonly stacks: ReturnType<typeof stackOf>[]
  readonly upperFloor?: boolean
}

function projectOf({
  walls = rectangleWalls(),
  stacks,
  upperFloor = false,
}: StoryOptions): Project {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  const ground = createFloor('Ground', { id: GROUND_FLOOR_ID, walls })
  project.floors = [ground]
  if (upperFloor) {
    project.floors.push(
      createFloor('Upper', { id: UPPER_FLOOR_ID, elevation: ground.defaultCeilingHeight }),
    )
  }
  project.chimneys = stacks
  return project
}

/** The plan, the tool rail, and the inspector over an invented story that holds the given stacks. */
export function mountStory(options: StoryOptions & { readonly activeFloorId?: string }) {
  const mounted = mountRoofTool({
    project: projectOf(options),
    activeFloorId: options.activeFloorId ?? GROUND_FLOOR_ID,
    withInspector: true,
  })
  const stackNamed = (id: string) =>
    (mounted.session.getProject().chimneys ?? []).find((stack) => stack.id === id)!
  return {
    ...mounted,
    select: (...ids: string[]): void =>
      act(() => mounted.selection.setSelection(ids.map((id) => elementRefOf(`chimney:${id}`)))),
    rotationOf: (id: string): number => stackNamed(id).rotation,
    positionOf: (id: string): Point => stackNamed(id).position,
    turnCommands: () => mounted.dispatched().filter((command) => command.type === SET_CHIMNEY),
  }
}
