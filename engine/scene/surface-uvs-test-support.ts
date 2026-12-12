import { planToWorld } from '../../core'
import type { Point } from '../../core'

export const worldPositions = (...points: { plan: Point; height: number }[]): number[] =>
  points.flatMap(({ plan, height }) => {
    const world = planToWorld(plan, height)
    return [world.x, world.y, world.z]
  })
