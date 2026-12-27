import { Group, type Mesh } from 'three'
import { describe, expect, it } from 'vitest'

import { deriveSceneGraph, type RoofPoint, type WallSceneNode } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { readPositions } from '../testing'

import { addHeadBands } from './wall-head-band'
import { isOverOpenStretch } from './wall-span'
import { meshesOf } from './wall-test-support'
import {
  AHEAD,
  at,
  BACK,
  drawnTriangles,
  expectArea,
  expectCap,
  expectFace,
  expectWallSurface,
  EXTERIOR,
  INTERIOR,
  openEdges,
  UNDER_THE_ROOF,
  upright,
  type DrawnTriangle,
} from './wall-top-cut-test-support'

const HEAD_MM = 2200
const WALL_TOP_MM = 2700
const BAND_MM = WALL_TOP_MM - HEAD_MM
/** The south wall of the invented house runs along plan x with the room on its +y side. */
const HALF_WALL_MM = 75
const THICKNESS_MM = 2 * HALF_WALL_MM
/** How far a cut reaches past the stretch and the faces of the wall. */
const MARGIN_MM = 500

function southWallWithHeadedBay(): WallSceneNode {
  const scene = deriveSceneGraph(houseProject(houseFloor([southBay({ headHeight: HEAD_MM })])))
  const south = scene.walls.find((wall) => wall.id === 'wall:south')
  if (south === undefined) throw new Error('no south wall in the scene')
  return south
}

const SOUTH = southWallWithHeadedBay()
const { from: FROM, to: TO } = SOUTH.openStretches![0]!
const LENGTH = TO - FROM
const MIDDLE = (FROM + TO) / 2

/** The bands over the bay, which end square where no host piece meets them. */
function bandsUnder(topCut?: RoofPoint[][]): Mesh[] {
  const group = new Group()
  addHeadBands(group, {
    graph: { vertices: [], edges: [] },
    footprints: [],
    walls: [{ ...SOUTH, ...(topCut && { topCut }) }],
    materials: new NeutralMaterialProvider(),
  })
  return meshesOf(group)
}

function bandUnder(topCut: RoofPoint[][]): DrawnTriangle[] {
  const [band, ...others] = bandsUnder(topCut)
  expect(others).toHaveLength(0)
  expect(band!.userData.entityId).toBe('wall:south')
  expect(isOverOpenStretch(band!)).toBe(true)
  return drawnTriangles(band!)
}

interface Ground {
  x: [number, number]
  y?: [number, number]
}

const ACROSS: [number, number] = [-HALF_WALL_MM - MARGIN_MM, HALF_WALL_MM + MARGIN_MM]
const ALONG: [number, number] = [FROM - MARGIN_MM, TO + MARGIN_MM]

/** One flat piece of a cut over a rectangle of the plan. */
function cut({ x, y = ACROSS }: Ground, heightAt: (x: number, y: number) => number): RoofPoint[][] {
  const corner = (cx: number, cy: number): RoofPoint => at(cx, cy, heightAt(cx, cy))
  return [[corner(x[0], y[0]), corner(x[1], y[0]), corner(x[1], y[1]), corner(x[0], y[1])]]
}

const lowest = (triangles: readonly DrawnTriangle[]): number =>
  Math.min(...triangles.flatMap(({ corners }) => corners.map((corner) => corner.y)))

describe('the band of host wall over the head of a bay under a roof', () => {
  it('lowers its top and its outer face under the plane that cuts the outer half', () => {
    const eave = (y: number): number => WALL_TOP_MM + y / 2
    const outerHalf = cut({ x: ALONG, y: [ACROSS[0], 0] }, (_, y) => eave(y))

    const band = bandUnder(outerHalf)

    expectCap(band, LENGTH * THICKNESS_MM, (corner, middle) =>
      corner.y < -0.01 || middle.y < 0 ? eave(corner.y) - UNDER_THE_ROOF : WALL_TOP_MM,
    )
    const outerRise = eave(-HALF_WALL_MM) - UNDER_THE_ROOF - HEAD_MM
    expectFace(upright(band, INTERIOR, HALF_WALL_MM), LENGTH * BAND_MM, 'left')
    expectFace(upright(band, EXTERIOR, HALF_WALL_MM), LENGTH * outerRise, 'right')
    const slopedEnd = (BAND_MM - UNDER_THE_ROOF + outerRise) / 2
    const endArea = HALF_WALL_MM * (BAND_MM + slopedEnd)
    expectWallSurface(upright(band, BACK, -FROM), endArea)
    expectWallSurface(upright(band, AHEAD, TO), endArea)
    expect(openEdges(band)).toEqual([])
  })

  it('starts where a roof that falls along the wall crosses the head height', () => {
    const [low, high] = [HEAD_MM - 100, HEAD_MM + 300]
    const roofAt = (x: number): number => low + ((high - low) * (x - FROM)) / LENGTH
    const crossing = FROM + ((HEAD_MM + UNDER_THE_ROOF - low) / (high - low)) * LENGTH

    const band = bandUnder(cut({ x: ALONG }, roofAt))

    expectCap(band, (TO - crossing) * THICKNESS_MM, (corner) => roofAt(corner.x) - UNDER_THE_ROOF)
    expect(lowest(band)).toBeCloseTo(HEAD_MM, 2)
    const rise = high - UNDER_THE_ROOF - HEAD_MM
    expectArea(upright(band, INTERIOR, HALF_WALL_MM), ((TO - crossing) * rise) / 2)
    expectArea(upright(band, EXTERIOR, HALF_WALL_MM), ((TO - crossing) * rise) / 2)
    expectWallSurface(upright(band, AHEAD, TO), THICKNESS_MM * rise)
    expect(openEdges(band)).toEqual([])
  })

  it('leaves out the part of the stretch where the cut is below the head height', () => {
    const westHalf = cut({ x: [ALONG[0], MIDDLE] }, () => HEAD_MM - 200)

    const band = bandUnder(westHalf)

    expectCap(band, (TO - MIDDLE) * THICKNESS_MM, () => WALL_TOP_MM)
    expect(lowest(band)).toBeCloseTo(HEAD_MM, 2)
    expectWallSurface(upright(band, BACK, -MIDDLE), THICKNESS_MM * BAND_MM)
    expect(openEdges(band)).toEqual([])
  })

  it.each([
    ['below the head height', HEAD_MM - 50],
    ['so low that the gap under it reaches the head height', HEAD_MM + UNDER_THE_ROOF],
  ])('is not built under a roof %s over the whole stretch', (_, roof) => {
    expect(bandsUnder(cut({ x: ALONG }, () => roof))).toHaveLength(0)
  })

  it('draws the same vertices when the cut of the wall ends short of the stretch', () => {
    const short = cut({ x: [ALONG[0], FROM - 200] }, () => HEAD_MM - 200)

    const [band] = bandsUnder(short)
    const [uncut] = bandsUnder()

    expect(readPositions(band!.geometry)).toEqual(readPositions(uncut!.geometry))
  })
})
