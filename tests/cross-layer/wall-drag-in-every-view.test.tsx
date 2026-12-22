import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pathEnd, pathStart, type SceneGraph } from '../../core'
import { mountDragPlan, WALL_END, WALL_START } from '../../editor/plan/plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const NORTH_OF_END = { x: WALL_END.x, y: 1000 }

function lengthOf(from: { x: number; y: number }, to: { x: number; y: number }): number {
  return Math.hypot(to.x - from.x, to.y - from.y)
}

function sceneWallLength(graph: SceneGraph): number {
  const { path } = graph.walls[0]!
  return lengthOf(pathStart(path), pathEnd(path))
}

describe('a drag of a wall end, before release', () => {
  it('gives the plan document and the scene graph the same wall length', () => {
    const plan = mountDragPlan('wall')
    plan.pressDown(WALL_END)

    plan.dragTo(NORTH_OF_END)

    const draggedLength = lengthOf(WALL_START, NORTH_OF_END)
    expect(sceneWallLength(plan.session.getSceneGraph())).toBeCloseTo(draggedLength)
    expect(lengthOf(plan.project().floors[0]!.walls[0]!.start, plan.wallEnd())).toBeCloseTo(
      draggedLength,
    )
  })

  it('tells a subscriber, such as the 3D view, about each step as work in progress, not as committed', () => {
    const plan = mountDragPlan('wall')
    const committedFlags: boolean[] = []
    plan.session.subscribe((change) => committedFlags.push(change.committed !== null))
    plan.pressDown(WALL_END)

    plan.dragTo(NORTH_OF_END)

    expect(committedFlags.length).toBeGreaterThan(0)
    expect(committedFlags).not.toContain(true)
  })
})
