import { describe, expect, it } from 'vitest'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  chimneyProject,
  originChimney,
} from '../../commands/testing/chimney-fixture'
import { createWall } from '../../model/factories'
import type { Point, Project } from '../../model/types'
import { deriveChimneyNodes } from '../../scene/chimney-scene-node'
import { SvgPlanExporter } from './svg-plan-exporter'

const MARGIN_MM = 100
const WALL_LENGTH_MM = 4000
const ROOM_DEPTH_MM = 3000
const STACK_CENTER: Point = { x: 2000, y: 1500 }
// The exporter's wall ink, read from the wall shapes it draws (the constant is private).
// The canvas wall poche, DEFAULT_PLAN_PALETTE.poche in editor/plan/plan-palette.ts (core cannot import editor).
const WALL_POCHE = '#d9cdb4'
const WALL_INK = '#222222'

/** Two walls whose ends bound the plan at 4000 by 3000, with the stack inside that box. */
function houseWithWalls(chimneys?: Project['chimneys']): Project {
  const project = chimneyProject(chimneys)
  const walls = [
    createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }, { id: 'wall-a' }),
    createWall(
      { x: WALL_LENGTH_MM, y: 0 },
      { x: WALL_LENGTH_MM, y: ROOM_DEPTH_MM },
      { id: 'wall-b' },
    ),
  ]
  project.floors = project.floors.map((floor) => ({ ...floor, walls }))
  return project
}

function groundPlan(project: Project): string {
  return new SvgPlanExporter().export(project, { floorIds: [GROUND_FLOOR_ID] }).content
}

/**
 * Plan millimeters to SVG: x shifts past the margin, and y flips about the top. The west end of
 * one wall and the north end of the other are free and square, so each bounds the plan.
 */
function toSvg(point: Point): Point {
  return { x: point.x + MARGIN_MM, y: ROOM_DEPTH_MM - point.y + MARGIN_MM }
}

function chimneyShapes(svg: string): string[] {
  return svg.match(/<[a-z]+ [^>]*data-node-id="chimney:[^>]*>/g) ?? []
}

function pointsOf(shape: string): Point[] {
  const numbers =
    /points="([^"]*)"/
      .exec(shape)?.[1]
      ?.split(/[\s,]+/)
      .map(Number) ?? []
  return Array.from({ length: numbers.length / 2 }, (_, index) => ({
    x: numbers[index * 2] ?? Number.NaN,
    y: numbers[index * 2 + 1] ?? Number.NaN,
  }))
}

describe('SVG export of chimney stacks', () => {
  const stack = originChimney('stack', { position: STACK_CENTER })

  it('draws a stack that crosses the floor as one closed filled shape with its four corners', () => {
    const project = houseWithWalls([stack])
    const node = deriveChimneyNodes(project, () => undefined).find(
      (candidate) => candidate.floorId === GROUND_FLOOR_ID,
    )

    const shapes = chimneyShapes(groundPlan(project))

    expect(shapes).toHaveLength(1)
    expect(shapes[0]).toMatch(/^<polygon /)
    expect(shapes[0]).toContain(`fill="${WALL_POCHE}"`)
    expect(shapes[0]).toContain(`data-node-id="${node?.id}"`)
    expect(pointsOf(shapes[0] ?? '')).toEqual(node?.corners.map(toSvg))
  })

  it('draws the stack after the wall shapes in document order', () => {
    const svg = groundPlan(houseWithWalls([stack]))
    const walls = svg.lastIndexOf(`data-floor-id="${GROUND_FLOOR_ID}"`)

    expect(walls).toBeGreaterThan(-1)
    expect(svg.indexOf('data-node-id="chimney:')).toBeGreaterThan(walls)
  })

  it('draws nothing for a floor the stack does not cross', () => {
    const aboveStack = originChimney('above', {
      position: STACK_CENTER,
      baseFloorId: UPPER_FLOOR_ID,
    })

    expect(chimneyShapes(groundPlan(houseWithWalls([aboveStack])))).toEqual([])
  })

  it('exports the same text for a project with no stack as with an empty list', () => {
    expect(groundPlan(houseWithWalls([]))).toBe(groundPlan(houseWithWalls()))
    expect(groundPlan(houseWithWalls())).not.toContain('chimney')
  })

  it('adds no layer and no stray text to a plan with no stack', () => {
    const svg = groundPlan(houseWithWalls())

    expect(svg).not.toContain('data-layer="elements-')
    expect(svg.replace(/<[^>]*>/g, '').trim()).toBe('')
  })

  it('fills the stack with the wall poche and outlines it in the wall ink', () => {
    const svg = groundPlan(houseWithWalls([stack]))
    const shape = chimneyShapes(svg)[0] ?? ''
    const wallShape = svg.match(/<path [^>]*data-floor-id="[^>]*>/)?.[0] ?? ''

    expect(wallShape).toContain(`fill="${WALL_INK}"`)
    expect(shape).toContain(`stroke="${WALL_INK}"`)
    expect(Number(/stroke-width="([^"]*)"/.exec(shape)?.[1])).toBeGreaterThan(0)
  })

  it('wraps the stack in an at-walls element layer group that follows the walls layer', () => {
    const svg = groundPlan(houseWithWalls([stack]))
    const group = /<g [^>]*data-layer="elements-at-walls"[^>]*>([\s\S]*?)<\/g>/.exec(svg)

    expect(group?.[1]).toContain('data-node-id="chimney:')
    expect(svg.indexOf('data-layer="elements-at-walls"')).toBeGreaterThan(
      svg.indexOf('data-layer="walls"'),
    )
    expect(svg).not.toContain('data-layer="chimneys"')
    expect(groundPlan(houseWithWalls([]))).not.toContain('data-layer="elements-at-walls"')
  })

  it('keeps a stack past every wall inside the drawing', () => {
    const outside = originChimney('outside', {
      position: { x: WALL_LENGTH_MM + 600, y: 1500 },
    })
    const svg = groundPlan(houseWithWalls([outside]))
    const [, width, height] = /<svg [^>]*width="([\d.]+)" height="([\d.]+)"/.exec(svg) ?? []
    const points = pointsOf(chimneyShapes(svg)[0] ?? '')

    expect(points).toHaveLength(4)
    for (const point of points) {
      expect(point.x).toBeGreaterThanOrEqual(0)
      expect(point.x).toBeLessThanOrEqual(Number(width))
      expect(point.y).toBeGreaterThanOrEqual(0)
      expect(point.y).toBeLessThanOrEqual(Number(height))
    }
    expect(Math.max(...points.map((point) => point.x))).toBe(Number(width) - MARGIN_MM)
  })

  it('frames a floor whose only content is a stack by the stack', () => {
    const project = chimneyProject([stack])
    const node = deriveChimneyNodes(project, () => undefined).find(
      (candidate) => candidate.floorId === GROUND_FLOOR_ID,
    )
    const xs = node?.corners.map((corner) => corner.x) ?? []
    const ys = node?.corners.map((corner) => corner.y) ?? []
    const svg = groundPlan(project)

    expect(pointsOf(chimneyShapes(svg)[0] ?? '')).toEqual(
      node?.corners.map((corner) => ({
        x: corner.x - Math.min(...xs) + MARGIN_MM,
        y: Math.max(...ys) - corner.y + MARGIN_MM,
      })),
    )
    expect(svg).toMatch(
      new RegExp(
        `<svg [^>]*width="${Math.max(...xs) - Math.min(...xs) + 2 * MARGIN_MM}" height="${Math.max(...ys) - Math.min(...ys) + 2 * MARGIN_MM}"`,
      ),
    )
  })
})
