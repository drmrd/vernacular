import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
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
  armChimneyTool,
  liveRegionText,
  press,
} from '../elements/chimney/chimney-tool-test-support'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  mountRoofTool,
  rectangleWalls,
} from '../elements/roof/roof-tool-test-support'

afterEach(cleanup)

const STACK_ID = 'c1'
const OTHER_STACK_ID = 'c2'
const OPEN_FLOOR: Point = { x: 2000, y: 3000 }

function stackOf(id: string, position: Point, rotation: number) {
  return createChimney({ id, position, rotation, baseFloorId: GROUND_FLOOR_ID })
}

interface StoryOptions {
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

function mountStory(options: StoryOptions & { readonly activeFloorId?: string }) {
  const mounted = mountRoofTool({
    project: projectOf(options),
    activeFloorId: options.activeFloorId ?? GROUND_FLOOR_ID,
    withInspector: true,
  })
  return {
    ...mounted,
    select: (...ids: string[]): void =>
      act(() => mounted.selection.setSelection(ids.map((id) => elementRefOf(`chimney:${id}`)))),
    rotationOf: (id: string): number =>
      (mounted.session.getProject().chimneys ?? []).find((stack) => stack.id === id)!.rotation,
    turnCommands: () => mounted.dispatched().filter((command) => command.type === SET_CHIMNEY),
  }
}

describe('R with something else than one stack selected, or aimed elsewhere', () => {
  it.each([
    ['nothing selected', []],
    ['a wall alone', ['wall:wall-0']],
    ['a stack and a wall', ['chimney:c1', 'wall:wall-0']],
    ['two stacks', ['chimney:c1', 'chimney:c2']],
  ])('does nothing with %s', async (_name, keys) => {
    const story = mountStory({
      stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0), stackOf(OTHER_STACK_ID, { x: 5000, y: 3000 }, 0)],
    })
    act(() => story.selection.setSelection(keys.map(elementRefOf)))
    const saidBefore = liveRegionText()

    await press('r')
    await press('R', 1, { shiftKey: true })

    expect(story.dispatched()).toEqual([])
    expect(story.rotationOf(STACK_ID)).toBe(0)
    expect(story.rotationOf(OTHER_STACK_ID)).toBe(0)
    expect(liveRegionText()).toBe(saidBefore)
  })

  it.each([
    ['Meta', { metaKey: true }],
    ['Control', { ctrlKey: true }],
    ['Alt', { altKey: true }],
  ])('does nothing with %s held', async (_name, held) => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)

    await press('r', 1, held)

    expect(story.dispatched()).toEqual([])
    expect(story.rotationOf(STACK_ID)).toBe(0)
  })

  it('does not turn the stack when R is typed in a field of its inspector', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)
    const saidBefore = liveRegionText()

    await userEvent.type(screen.getByLabelText('Width'), 'r{Shift>}R{/Shift}')

    expect(story.dispatched()).toEqual([])
    expect(story.rotationOf(STACK_ID)).toBe(0)
    expect(liveRegionText()).toBe(saidBefore)
  })

  it('leaves the selected stack alone under the Chimney tool, which owns R there', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    await armChimneyTool()
    story.select(STACK_ID)

    await press('r')

    expect(story.dispatched()).toEqual([])
    expect(story.rotationOf(STACK_ID)).toBe(0)
  })
})
