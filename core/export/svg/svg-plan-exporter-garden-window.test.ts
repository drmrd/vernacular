// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, HOUSE_WALL_THICKNESS_MM } from '../../bay/bay-house-test-support'
import { createOpening } from '../../model/factories'
import type { Opening, Point } from '../../model/types'
import { SvgPlanExporter } from './svg-plan-exporter'
import { pathDataOf, ringsOfPathData } from './svg-room-cut-test-support'
import { wallBoxOf } from './wall-ink-test-support'

const NORTH_MM = 6000
const WINDOW_CENTER_MM = 4000
const WINDOW_WIDTH_MM = 900
const DEFAULT_PROJECTION_MM = 350
const DEEP_PROJECTION_MM = 500
const HALF_WALL_MM = HOUSE_WALL_THICKNESS_MM / 2
const OUTER_FACE_MM = -HALF_WALL_MM
const TOLERANCE_DIGITS = 3

function windowOf(type: string, projection?: number): Opening {
  return {
    ...createOpening({
      id: 'window-1',
      type,
      hostWallId: 'south',
      position: WINDOW_CENTER_MM,
      width: WINDOW_WIDTH_MM,
    }),
    ...(projection === undefined ? {} : { projection }),
  }
}

function exportedPlan(opening: Opening): string {
  const floor = houseFloor([], { openings: [opening] })
  return new SvgPlanExporter().export(houseProject(floor)).content
}

function numbersOf(text: string | undefined): number[] {
  return (text ?? '')
    .split(/[\s,]+/)
    .filter((part) => part !== '')
    .map(Number)
}

function attribute(shape: string, name: string): number {
  return Number.parseFloat(new RegExp(`\\s${name}="([^"]*)"`).exec(shape)?.[1] ?? 'NaN')
}

/** Every point that a line, a polygon, a polyline, a path, a disc, or a rectangle reaches. */
function drawnPoints(svg: string): Point[] {
  const points: Point[] = []
  for (const shape of svg.match(/<(?:polygon|polyline)\s[^>]*>/g) ?? []) {
    const numbers = numbersOf(/\spoints="([^"]*)"/.exec(shape)?.[1])
    for (let index = 0; index + 1 < numbers.length; index += 2) {
      points.push({ x: numbers[index] as number, y: numbers[index + 1] as number })
    }
  }
  for (const line of svg.match(/<line\s[^>]*>/g) ?? []) {
    points.push({ x: attribute(line, 'x1'), y: attribute(line, 'y1') })
    points.push({ x: attribute(line, 'x2'), y: attribute(line, 'y2') })
  }
  for (const rect of svg.match(/<rect\s[^>]*>/g) ?? []) {
    const [x, y] = [attribute(rect, 'x'), attribute(rect, 'y')]
    points.push({ x, y }, { x: x + attribute(rect, 'width'), y: y + attribute(rect, 'height') })
  }
  return [...points, ...discExtents(svg), ...pathPoints(svg)]
}

function pathPoints(svg: string): Point[] {
  const paths = svg.match(/<path\s[^>]*>/g) ?? []
  return paths.flatMap((path) =>
    ringsOfPathData(pathDataOf(path) ?? '').flatMap(({ points }) => points),
  )
}

/** The two far corners of the box around each disc of the plan. */
function discExtents(svg: string): Point[] {
  return (svg.match(/<circle\s[^>]*>/g) ?? []).flatMap((disc) => {
    const [x, y, radius] = [attribute(disc, 'cx'), attribute(disc, 'cy'), attribute(disc, 'r')]
    return [
      { x: x - radius, y: y - radius },
      { x: x + radius, y: y + radius },
    ]
  })
}

/** The width and the height of the view box of the exported plan, in SVG units. */
function viewBoxSize(svg: string): { width: number; height: number } {
  const box = numbersOf(/<svg\s[^>]*viewBox="([^"]*)"/.exec(svg)?.[1])
  return { width: box[2] ?? NaN, height: box[3] ?? NaN }
}

/** The drawn points that lie outside the view box, which starts at the origin of the SVG. */
function pointsOutsideTheView(svg: string): Point[] {
  const { width, height } = viewBoxSize(svg)
  return drawnPoints(svg).filter(({ x, y }) => x < 0 || y < 0 || x > width || y > height)
}

/**
 * The drawn points in the millimeters of the house. No window on the south wall touches the west
 * or the north wall, and y runs the other way in an SVG, so the outer faces of those two walls, at
 * the left and the top of the wall shapes, say where the house lies in the SVG.
 */
function houseCoordinates(svg: string): Point[] {
  const walls = wallBoxOf(new DOMParser().parseFromString(svg, 'image/svg+xml'))
  const originX = walls.minX + HALF_WALL_MM
  const northY = walls.minY + HALF_WALL_MM
  return drawnPoints(svg).map(({ x, y }) => ({ x: x - originX, y: NORTH_MM - (y - northY) }))
}

/** The points of the drawing that lie outside the south wall, beyond the outer face. */
function pointsBeyondTheWall(svg: string): Point[] {
  return houseCoordinates(svg).filter(({ y }) => y < OUTER_FACE_MM - 1)
}

function farthestOutMm(svg: string): number {
  return Math.min(...houseCoordinates(svg).map(({ y }) => y))
}

describe('SVG export of a garden window', () => {
  it('draws the box of the default projection of its type outside the outer face of the wall', () => {
    const svg = exportedPlan(windowOf('garden-window'))

    expect(farthestOutMm(svg)).toBeCloseTo(OUTER_FACE_MM - DEFAULT_PROJECTION_MM, TOLERANCE_DIGITS)
  })

  it('draws the box as deep as the stored projection', () => {
    const svg = exportedPlan(windowOf('garden-window', DEEP_PROJECTION_MM))

    expect(farthestOutMm(svg)).toBeCloseTo(OUTER_FACE_MM - DEEP_PROJECTION_MM, TOLERANCE_DIGITS)
  })

  it('draws the box across the width of the window and no wider', () => {
    const svg = exportedPlan(windowOf('garden-window'))

    const xs = pointsBeyondTheWall(svg).map(({ x }) => x)

    expect(Math.min(...xs)).toBeCloseTo(WINDOW_CENTER_MM - WINDOW_WIDTH_MM / 2, TOLERANCE_DIGITS)
    expect(Math.max(...xs)).toBeCloseTo(WINDOW_CENTER_MM + WINDOW_WIDTH_MM / 2, TOLERANCE_DIGITS)
  })

  it('draws nothing beyond the wall for a window of a type that does not project', () => {
    const svg = exportedPlan(windowOf('double-hung-window', DEEP_PROJECTION_MM))

    expect(pointsBeyondTheWall(svg)).toEqual([])
  })

  it('keeps the whole box of a garden window inside the view box of the export', () => {
    const svg = exportedPlan(windowOf('garden-window', DEEP_PROJECTION_MM))

    expect(pointsOutsideTheView(svg)).toEqual([])
  })

  it('keeps every point inside the view box for a window of a type that does not project', () => {
    const svg = exportedPlan(windowOf('double-hung-window'))

    expect(pointsOutsideTheView(svg)).toEqual([])
  })
})
