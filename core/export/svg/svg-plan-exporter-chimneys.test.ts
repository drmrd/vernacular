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

/** Two walls whose ends bound the plan at 4000 by 3000, with the stack inside that box. */
function houseWithWalls(chimneys?: Project['chimneys']): Project {
  const project = chimneyProject(chimneys)
  const walls = [
    createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }, { id: 'wall-a' }),
    createWall({ x: WALL_LENGTH_MM, y: 0 }, { x: WALL_LENGTH_MM, y: ROOM_DEPTH_MM }, { id: 'b' }),
  ]
  project.floors = project.floors.map((floor) => ({ ...floor, walls }))
  return project
}

function groundPlan(project: Project): string {
  return new SvgPlanExporter().export(project, { floorIds: [GROUND_FLOOR_ID] }).content
}

/** Plan millimeters to SVG: x shifts by the margin, and y flips about the top of the content. */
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
    expect(shapes[0]).toMatch(/ fill="(?!none")[^"]+"/)
    expect(shapes[0]).toContain(`data-node-id="${node?.id}"`)
    expect(pointsOf(shapes[0] ?? '')).toEqual(node?.corners.map(toSvg))
  })

  it('draws the stack after the wall shapes in document order', () => {
    const svg = groundPlan(houseWithWalls([stack]))

    expect(svg.indexOf('data-node-id="chimney:')).toBeGreaterThan(
      svg.lastIndexOf('data-node-id="wall:'),
    )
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
})
