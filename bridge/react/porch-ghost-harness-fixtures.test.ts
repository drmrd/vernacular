import { describe, expect, it } from 'vitest'

import type { GhostPrism, Point, PorchSceneNode } from '../../core'
import { HARNESS_FIXTURES, type HarnessScene } from './harness-fixtures'
import { harnessPlacementGhost } from './porch-ghost-harness-fixtures'

// The two harness scenes that show the ghost of steps a tool is about to place, drawn beside the
// placed flight of the porch fixture so a baseline judges the faint look next to the real steps.

const GHOST_COLOR = '#c8a25a'
const SNAP_SLACK_MM = 1
const GHOST_SCENES: readonly HarnessScene[] = ['porch-steps-ghost', 'porch-steps-ghost-floating']

function porchOf(scene: HarnessScene): PorchSceneNode {
  const nodes = (HARNESS_FIXTURES[scene].elements.porch ?? []) as readonly PorchSceneNode[]
  expect(nodes).toHaveLength(1)
  return nodes[0] as PorchSceneNode
}

function placedFlightOf(scene: HarnessScene): PorchSceneNode['flights'][number] {
  const flights = porchOf(scene).flights
  expect(flights).toHaveLength(1)
  return flights[0] as PorchSceneNode['flights'][number]
}

function ghostOf(scene: HarnessScene) {
  const ghost = harnessPlacementGhost(scene, GHOST_COLOR)
  if (ghost === undefined) throw new Error(`the scene ${scene} draws no ghost`)
  return ghost
}

function cornersOf(prisms: readonly Pick<GhostPrism, 'footprint'>[]): Point[] {
  return prisms.flatMap((prism) => prism.footprint)
}

function rangeOf(points: readonly Point[], axis: 'x' | 'y'): { min: number; max: number } {
  const values = points.map((point) => point[axis])
  return { min: Math.min(...values), max: Math.max(...values) }
}

describe('the porch scenes of the harness that draw a placement ghost', () => {
  it.each(GHOST_SCENES)('%s is the porch fixture, with its placed flight', (scene) => {
    const { treads, bottom } = placedFlightOf(scene)
    const fixture = placedFlightOf('porch')

    expect(treads.length).toBeGreaterThan(0)
    expect({ treads, bottom }).toEqual({ treads: fixture.treads, bottom: fixture.bottom })
  })

  it.each(GHOST_SCENES)('%s hands the ghost the color it is given', (scene) => {
    expect(ghostOf(scene).color).toBe(GHOST_COLOR)
  })

  it('draws no ghost for any other scene', () => {
    const others = (Object.keys(HARNESS_FIXTURES) as HarnessScene[]).filter(
      (scene) => !GHOST_SCENES.includes(scene),
    )

    expect(others.length).toBeGreaterThan(0)
    expect(
      others.filter((scene) => harnessPlacementGhost(scene, GHOST_COLOR) !== undefined),
    ).toEqual([])
  })
})

describe('porch-steps-ghost', () => {
  it('is a snapped ghost of a flight like the placed one, down to the grade and up to the tread tops', () => {
    const ghost = ghostOf('porch-steps-ghost')
    const placed = placedFlightOf('porch-steps-ghost')

    expect(ghost.snapped).toBe(true)
    expect(ghost.prisms.map((prism) => prism.top)).toEqual(placed.treads.map((tread) => tread.top))
    expect(ghost.prisms.map((prism) => prism.bottom)).toEqual(
      placed.treads.map(() => placed.bottom),
    )
  })

  it('stands on the same side as the placed flight, reaching as far out and no further', () => {
    const ghost = rangeOf(cornersOf(ghostOf('porch-steps-ghost').prisms), 'y')
    const placed = rangeOf(
      placedFlightOf('porch-steps-ghost').treads.flatMap((tread) => tread.corners),
      'y',
    )

    expect(ghost.min).toBeCloseTo(placed.min, 0)
    expect(ghost.max).toBeCloseTo(placed.max, 0)
  })

  it('stands beside the placed flight with clear ground between them, not over it', () => {
    const ghost = rangeOf(cornersOf(ghostOf('porch-steps-ghost').prisms), 'x')
    const placed = rangeOf(
      placedFlightOf('porch-steps-ghost').treads.flatMap((tread) => tread.corners),
      'x',
    )

    const clearOfIt =
      ghost.max < placed.min - SNAP_SLACK_MM || ghost.min > placed.max + SNAP_SLACK_MM
    expect(clearOfIt).toBe(true)
  })
})

describe('porch-steps-ghost-floating', () => {
  it('is a floating ghost, drawn fainter than a snapped one', () => {
    expect(ghostOf('porch-steps-ghost-floating').snapped).toBe(false)
  })

  it('floats over the lawn in front of the porch, clear of the placed flight and its deck', () => {
    const ghost = rangeOf(cornersOf(ghostOf('porch-steps-ghost-floating').prisms), 'y')
    const placed = rangeOf(
      placedFlightOf('porch-steps-ghost-floating').treads.flatMap((tread) => tread.corners),
      'y',
    )

    expect(ghost.max).toBeLessThan(placed.min - SNAP_SLACK_MM)
  })

  it('has as many prisms as the placed flight has treads', () => {
    expect(ghostOf('porch-steps-ghost-floating').prisms).toHaveLength(
      placedFlightOf('porch-steps-ghost-floating').treads.length,
    )
  })
})
