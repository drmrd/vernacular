import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, houseWalls } from '../../bay/bay-house-test-support'
import { sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import { createWall } from '../../model/factories'
import type { Point, Wall } from '../../model/types'
import { SvgPlanExporter } from './svg-plan-exporter'

const NORTH_MM = 6000
const LINE_TOLERANCE_MM = 1

interface Stroke {
  wallId: string
  from: Point
  to: Point
}

const BOX_AT = (id: string, position: number): Bay =>
  sampleBoxBay({ id, side: 'negative', position, depth: 900 })

function exportedPlan(bays: readonly Bay[], extraWalls: readonly Wall[] = []): string {
  const floor = houseFloor(bays, { walls: [...houseWalls(), ...extraWalls] })
  return new SvgPlanExporter().export(houseProject(floor)).content
}

function strokesOf(svg: string): Stroke[] {
  const pattern =
    /<line x1="([^"]*)" y1="([^"]*)" x2="([^"]*)" y2="([^"]*)" stroke="#222222"[^>]*data-node-id="wall:([^"]*)"\/>/g
  const lines = [...svg.matchAll(pattern)].map((match) => ({
    wallId: match[5] ?? '',
    from: { x: Number(match[1]), y: Number(match[2]) },
    to: { x: Number(match[3]), y: Number(match[4]) },
  }))
  return [...lines, ...discStrokesOf(svg)]
}

/** A disc is wall ink too. Along the line through its center it covers its diameter. */
function discStrokesOf(svg: string): Stroke[] {
  const pattern =
    /<circle cx="([^"]*)" cy="([^"]*)" r="([^"]*)"[^>]*data-node-id="wall:([^"]*)"\/>/g
  return [...svg.matchAll(pattern)].map((match) => {
    const [x, y, radius] = [Number(match[1]), Number(match[2]), Number(match[3])]
    return { wallId: match[4] ?? '', from: { x, y: y - radius }, to: { x, y: y + radius } }
  })
}

/** The strokes in house millimeters: the west wall lies on x = 0, the north wall on y = 6000. */
function strokesInTheHouse(svg: string): Stroke[] {
  const strokes = strokesOf(svg)
  const originX = strokes.find(({ wallId }) => wallId === 'west')?.from.x ?? Number.NaN
  const northY = strokes.find(({ wallId }) => wallId === 'north')?.from.y ?? Number.NaN
  const toHouse = (point: Point): Point => ({
    x: point.x - originX,
    y: NORTH_MM - (point.y - northY),
  })
  return strokes.map(({ wallId, from, to }) => ({ wallId, from: toHouse(from), to: toHouse(to) }))
}

/** Whether a stroke along the line x = `lineX` covers the point at `y` on it. */
function covers({ from, to }: Stroke, lineX: number, y: number): boolean {
  const [low, high] = [from.y, to.y].sort((a, b) => a - b)
  return (
    Math.abs(from.x - lineX) < LINE_TOLERANCE_MM &&
    Math.abs(to.x - lineX) < LINE_TOLERANCE_MM &&
    (low ?? Number.NaN) <= y &&
    y <= (high ?? Number.NaN)
  )
}

function strokedAt(strokes: readonly Stroke[], lineX: number, y: number): string[] {
  return strokes.filter((stroke) => covers(stroke, lineX, y)).map(({ wallId }) => wallId)
}

describe('SVG export of two box bays that touch, 900 deep, at 2900 and 4700 on the south wall', () => {
  // They touch along x = 3800. The side is 900 long and the window of the west bay stands from 150
  // to 750 along it, so the stretch from y = -750 to y = -150 is open and 150 of side is left at
  // each end.
  const strokes = strokesInTheHouse(exportedPlan([BOX_AT('west', 2900), BOX_AT('east', 4700)]))

  it('draws no stroke of the later bay over the window of the earlier bay', () => {
    expect(strokedAt(strokes, 3800, -450)).toEqual([])
    expect(strokedAt(strokes, 3800, -200)).toEqual([])
    expect(strokedAt(strokes, 3800, -700)).toEqual([])
  })

  it('still strokes the side of the later bay up to the jambs of that window', () => {
    expect(strokedAt(strokes, 3800, -75)).toContain('bay:east:facet:0')
    expect(strokedAt(strokes, 3800, -825)).toContain('bay:east:facet:0')
  })
})

describe('SVG export of a box bay, 900 deep, with a drawn wall along its west side', () => {
  // The bay is 1800 wide at 4000, so its west side stands on x = 3100.
  const wing = createWall({ x: 3100, y: 0 }, { x: 3100, y: -900 }, { id: 'wing', thickness: 100 })
  const strokes = strokesInTheHouse(exportedPlan([BOX_AT('bay-1', 4000)], [wing]))

  it('draws no stroke over the window in that side, from either wall', () => {
    expect(strokedAt(strokes, 3100, -450)).toEqual([])
  })
})
