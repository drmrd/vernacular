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
  turned,
  turnedRectangleWalls,
} from '../elements/roof/roof-tool-test-support'

afterEach(cleanup)

const STACK_ID = 'c1'
const OTHER_STACK_ID = 'c2'
const OPEN_FLOOR: Point = { x: 2000, y: 3000 }
const FLUSH_ON_SOUTH_OUTER_FACE: Point = { x: 4000, y: -405 }
const QUARTER_TURN = Math.PI / 2
const SKEW_DEGREES = 30
const SKEW = Math.PI / 6
const SKEW_PLUS_QUARTER = SKEW + QUARTER_TURN
const PRECISION = 9
/** Flush on the inner face of the south wall of the turned room: 100 mm of wall and half a stack in. */
const AGAINST_TURNED_WALL: Point = turned({ x: 4000, y: 405 }, SKEW_DEGREES)
const TURNED_ROOM_CENTER: Point = turned({ x: 4000, y: 3000 }, SKEW_DEGREES)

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

describe('R and Shift+R with one stack selected under Select', () => {
  it('turns the stack to the next quarter turn of its room with one change and says the angle', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)

    await press('r')

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
    expect(story.turnCommands()).toHaveLength(1)
    expect(story.turnCommands()[0]!.params).toEqual({
      chimneyId: STACK_ID,
      changes: { rotation: expect.closeTo(QUARTER_TURN, PRECISION) },
    })
    expect(liveRegionText()).toBe('Angle 90 degrees')
  })

  it('turns it back with Shift+R and says the angle', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, QUARTER_TURN)] })
    story.select(STACK_ID)

    await press('R', 1, { shiftKey: true })

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(0, PRECISION)
    expect(liveRegionText()).toBe('Angle 0 degrees')
  })

  it('wraps to 270 degrees with Shift+R from 0', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)

    await press('R', 1, { shiftKey: true })

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(3 * QUARTER_TURN, PRECISION)
    expect(liveRegionText()).toBe('Angle 270 degrees')
  })

  it('is one undo step for three turns', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)

    await press('r', 3)
    expect(story.rotationOf(STACK_ID)).toBeCloseTo(3 * QUARTER_TURN, PRECISION)
    act(() => story.session.undo())

    expect(story.rotationOf(STACK_ID)).toBe(0)
    expect(story.session.canUndo()).toBe(false)
  })

  it('turns one stop on each repeat of a held R, and one undo takes back the whole run', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0)] })
    story.select(STACK_ID)

    await press('r')
    await press('r', 2, { repeat: true })

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(3 * QUARTER_TURN, PRECISION)
    expect(liveRegionText()).toBe('Angle 270 degrees')
    act(() => story.session.undo())
    expect(story.rotationOf(STACK_ID)).toBe(0)
    expect(story.session.canUndo()).toBe(false)
  })
})

describe('R with one stack selected, by the walls around it', () => {
  it('turns a stack that stands against a wall of a turned room to the next stop square to it', async () => {
    const story = mountStory({
      walls: turnedRectangleWalls(SKEW_DEGREES),
      stacks: [stackOf(STACK_ID, AGAINST_TURNED_WALL, SKEW)],
    })
    story.select(STACK_ID)

    await press('r')

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(SKEW_PLUS_QUARTER, PRECISION)
    expect(liveRegionText()).toBe('Angle 120 degrees')
  })

  it('turns a stack that stands against the outer face of a wall by the quarter turns of that wall', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, FLUSH_ON_SOUTH_OUTER_FACE, 0)] })
    story.select(STACK_ID)

    await press('r')

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
  })

  it('reads the walls of the base floor of the stack, not those of the active floor', async () => {
    const story = mountStory({
      walls: turnedRectangleWalls(SKEW_DEGREES),
      upperFloor: true,
      activeFloorId: UPPER_FLOOR_ID,
      stacks: [stackOf(STACK_ID, AGAINST_TURNED_WALL, SKEW)],
    })
    story.select(STACK_ID)

    await press('r')

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(SKEW_PLUS_QUARTER, PRECISION)
  })

  it('reads no wall of another floor than the base floor of the stack', async () => {
    const story = mountStory({
      walls: turnedRectangleWalls(SKEW_DEGREES),
      upperFloor: true,
      stacks: [{ ...stackOf(STACK_ID, TURNED_ROOM_CENTER, 0), baseFloorId: UPPER_FLOOR_ID }],
    })
    story.select(STACK_ID)

    await press('r')

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(QUARTER_TURN, PRECISION)
  })
})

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

describe('R and the default action of the key', () => {
  function keydownOnWindow(key: string, held: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...held })
    act(() => {
      window.dispatchEvent(event)
    })
    return event
  }

  it.each([
    { when: 'one stack is selected', keys: ['chimney:c1'], held: {}, prevented: true },
    { when: 'nothing is selected', keys: [], held: {}, prevented: false },
    {
      when: 'two stacks are selected',
      keys: ['chimney:c1', 'chimney:c2'],
      held: {},
      prevented: false,
    },
    { when: 'a wall alone is selected', keys: ['wall:wall-0'], held: {}, prevented: false },
    {
      when: 'Control is held with one stack selected',
      keys: ['chimney:c1'],
      held: { ctrlKey: true },
      prevented: false,
    },
  ])('is prevented only when it turns the stack: $when', ({ keys, held, prevented }) => {
    const story = mountStory({
      stacks: [stackOf(STACK_ID, OPEN_FLOOR, 0), stackOf(OTHER_STACK_ID, { x: 5000, y: 3000 }, 0)],
    })
    act(() => story.selection.setSelection(keys.map(elementRefOf)))

    expect(keydownOnWindow('r', held).defaultPrevented).toBe(prevented)
  })
})
