import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createWall } from '../../model/factories'
import { chimneyProject, originChimney } from '../../commands/testing/chimney-fixture'
import type { PlacedPlanPrimitive } from '../../elements/plan-primitive'
import type { Point, Project } from '../../model/types'
import { deriveChimneyNodes } from '../../scene/chimney-scene-node'
import { deriveSceneGraph } from '../../scene/scene-graph'
import { sceneGraph } from '../../scene/scene-node-test-support'
import { createSvgView, planContentBounds } from './svg-view'
import type { PlanBounds } from '../../geometry/plan-bounds'

function emptyHouse(): Project {
  return createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
}

function drawnPolygon(points: readonly Point[]): PlacedPlanPrimitive {
  return {
    nodeId: 'drawn',
    primitive: { shape: 'polygon', points, layer: 'aboveWalls', style: { stroke: 'outline' } },
  }
}

function corner(x: number, y: number): Point {
  return { x, y }
}

function wallLoopHouse(): Project {
  const project = emptyHouse()
  project.floors = [
    createFloor('Ground', {
      id: 'g',
      walls: [
        createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'w1' }),
        createWall({ x: 4000, y: 0 }, { x: 4000, y: 3000 }, { id: 'w2' }),
      ],
    }),
  ]
  return project
}

describe('planContentBounds', () => {
  it('bounds a plan from its wall, room, opening, and dimension geometry', () => {
    const graph = deriveSceneGraph(wallLoopHouse())

    // The two walls have one corner; their other two ends are free and square.
    expect(planContentBounds(graph, [])).toEqual({
      min: { x: 0, y: -57 },
      max: { x: 4057, y: 3000 },
    })
  })

  it('grows each wall face by half of the effective thickness of its wall', () => {
    const project = wallLoopHouse()
    project.floors = project.floors.map((floor) => ({
      ...floor,
      walls: floor.walls.map((wall) => ({ ...wall, constructionProfile: 'solid-masonry-stone' })),
    }))

    expect(planContentBounds(deriveSceneGraph(project), [])).toEqual({
      min: { x: 0, y: -158 },
      max: { x: 4158, y: 3000 },
    })
  })

  it('widens the bounds to the box of each line of text', () => {
    // Two characters of 0.65 em at 280 mm: 364 wide, 1 em above the baseline and 0.3 em below.
    const label = { text: 'ab', at: corner(-1000, 5000) }

    const bounds = planContentBounds(deriveSceneGraph(wallLoopHouse()), [], [label])

    expect(bounds?.min.x).toBeCloseTo(-1182)
    expect(bounds?.min.y).toBeCloseTo(-57)
    expect(bounds?.max.x).toBeCloseTo(4057)
    expect(bounds?.max.y).toBeCloseTo(5280)
  })

  it('widens the bounds to eaves that lie outside the walls on all four sides', () => {
    const eaves = drawnPolygon([
      corner(-400, -300),
      corner(4400, -300),
      corner(4400, 3300),
      corner(-400, 3300),
    ])

    expect(planContentBounds(deriveSceneGraph(wallLoopHouse()), [eaves])).toEqual({
      min: { x: -400, y: -300 },
      max: { x: 4400, y: 3300 },
    })
  })

  it('keeps a drawn stack that lies past every wall inside the bounds', () => {
    const stack = drawnPolygon([
      corner(4500, 3500),
      corner(5000, 3500),
      corner(5000, 4000),
      corner(4500, 4000),
    ])

    expect(planContentBounds(deriveSceneGraph(wallLoopHouse()), [stack])).toEqual({
      min: { x: 0, y: -57 },
      max: { x: 5000, y: 4000 },
    })
  })

  it('bounds a plan that holds only a chimney stack by the drawn stack corners', () => {
    const project = chimneyProject([originChimney('stack', { position: { x: 2000, y: 1500 } })])
    const corners = deriveChimneyNodes(project, () => undefined).flatMap((node) => node.corners)
    const xs = corners.map((point) => point.x)
    const ys = corners.map((point) => point.y)

    expect(planContentBounds(deriveSceneGraph(project), [drawnPolygon(corners)])).toEqual({
      min: { x: Math.min(...xs), y: Math.min(...ys) },
      max: { x: Math.max(...xs), y: Math.max(...ys) },
    })
  })

  it('frames a hand-built graph with a chimney node without the chimney when nothing is drawn', () => {
    const project = chimneyProject([originChimney('stack', { position: { x: 2000, y: 1500 } })])
    const nodes = deriveChimneyNodes(project, () => undefined)

    expect(planContentBounds(sceneGraph({ elements: { chimney: nodes } }), [])).toBeNull()
  })

  it('returns null content bounds for an empty plan', () => {
    const project = emptyHouse()
    project.floors = [createFloor('Ground', { id: 'g' })]
    const graph = deriveSceneGraph(project)

    expect(planContentBounds(graph, [])).toBeNull()
  })
})

describe('createSvgView', () => {
  it('maps world y-up millimeters to SVG y-down user units within a margin', () => {
    const bounds: PlanBounds = { min: { x: 0, y: 0 }, max: { x: 4000, y: 3000 } }
    const view = createSvgView(bounds, { marginMm: 100 })

    expect(view.width).toBe(4200)
    expect(view.height).toBe(3200)
    // Top-left of content (largest world y) maps to the smallest SVG y.
    expect(view.project({ x: 0, y: 3000 })).toEqual({ x: 100, y: 100 })
    // Bottom-left of content (smallest world y) maps to the largest SVG y.
    expect(view.project({ x: 0, y: 0 })).toEqual({ x: 100, y: 3100 })
    // The y axis is flipped: a larger world y yields a smaller SVG y.
    expect(view.project({ x: 0, y: 3000 }).y).toBeLessThan(view.project({ x: 0, y: 0 }).y)
  })

  it('builds a minimal margin-only view for null bounds', () => {
    const view = createSvgView(null)

    expect(view.width).toBe(200)
    expect(view.height).toBe(200)
    expect(view.width).toBeGreaterThan(0)
    expect(view.height).toBeGreaterThan(0)

    const projected = view.project({ x: 0, y: 0 })
    expect(Number.isFinite(projected.x)).toBe(true)
    expect(Number.isFinite(projected.y)).toBe(true)
  })
})
