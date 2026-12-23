import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  WALL_NODE_PREFIX,
  createEmptyProject,
  createFloor,
  createWall,
  type Project,
  type Wall,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { GROUND_FLOOR_ID, mountRoofTool } from '../elements/roof/roof-tool-test-support'

afterEach(cleanup)

const WALL_ID = 'south'
const START = { x: 0, y: 0 }
const END = { x: 4000, y: 0 }

function planWith(walls: Wall[]): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: GROUND_FLOOR_ID, walls })]
  return project
}

function mountOver(walls: Wall[]) {
  const plan = mountRoofTool({ project: planWith(walls) })
  plan.turnSnappingOff()
  const lengths = () =>
    plan.session
      .getProject()
      .floors[0]!.walls.map(({ start, end }) => Math.hypot(end.x - start.x, end.y - start.y))
  return { ...plan, lengths }
}

describe('the plan never makes a wall with no length', () => {
  it('adds no wall when the wall tool is pressed again on the end it has just drawn to', () => {
    const plan = mountOver([])
    plan.changeTool('draw-wall')

    plan.pressAt(START)
    plan.pressAt(END)
    plan.pressAt(END)

    expect(plan.lengths()).toEqual([END.x])
  })

  it('keeps a length when one end of a wall is dragged onto the other', () => {
    const plan = mountOver([createWall(START, END, { id: WALL_ID })])
    act(() => plan.selection.select(elementRefOf(`${WALL_NODE_PREFIX}${WALL_ID}`)))

    plan.pressDown(END)
    plan.dragTo(START)
    plan.release(START)

    expect(plan.lengths()).toHaveLength(1)
    expect(plan.lengths()[0]).toBeGreaterThan(0.001)
  })
})
