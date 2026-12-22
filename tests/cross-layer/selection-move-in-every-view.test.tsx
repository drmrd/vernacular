import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pathStart } from '../../core'
import { mountDragPlan } from '../../editor/plan/plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const ON_THE_WALL = { x: 4000, y: 0 }
const ONE_METER_NORTH = { x: 4000, y: 1000 }
const WALL_START_AFTER_MOVE = { x: 0, y: 1000 }

describe('a move of the selected wall by its body, before release', () => {
  it('gives the plan document and the scene graph the same moved wall', () => {
    const plan = mountDragPlan('wall')
    plan.pressDown(ON_THE_WALL)

    plan.dragTo(ONE_METER_NORTH)

    const start = pathStart(plan.session.getSceneGraph().walls[0]!.path)
    expect({ x: start.x, y: start.y }).toEqual(WALL_START_AFTER_MOVE)
    expect(plan.project().floors[0]!.walls[0]!.start).toEqual(WALL_START_AFTER_MOVE)
  })

  it('tells a subscriber, such as the 3D view, about each step as work in progress, not as committed', () => {
    const plan = mountDragPlan('wall')
    const committedFlags: boolean[] = []
    plan.session.subscribe((change) => committedFlags.push(change.committed !== null))
    plan.pressDown(ON_THE_WALL)

    plan.dragTo(ONE_METER_NORTH)

    expect(committedFlags.length).toBeGreaterThan(0)
    expect(committedFlags).not.toContain(true)
  })
})
