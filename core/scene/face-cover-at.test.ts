import { describe, expect, it } from 'vitest'

import { PLAN_FINISH_HEIGHT_MM, crossingsAtHeight, faceCoverAt } from '../index'
import type { FaceCover, FacePolygon, SurfaceRef, WallFaceCovers } from '../index'

const regionSurface = (regionId: string): SurfaceRef => ({
  kind: 'finish-region',
  regionId,
  scope: 'room',
})

type Range = readonly [number, number]

function rect([fromMm, toMm]: Range, [bottomMm, topMm]: Range): FacePolygon {
  return [
    { x: fromMm, y: bottomMm },
    { x: toMm, y: bottomMm },
    { x: toMm, y: topMm },
    { x: fromMm, y: topMm },
  ]
}

/** A panel from 1000 to 2000 mm along the south wall, on top of a dado with a gap in it. */
const PANEL: FaceCover = {
  surface: regionSurface('panel'),
  pieces: [rect([1000, 2000], [0, 2400])],
}
const DADO: FaceCover = {
  surface: regionSurface('dado'),
  pieces: [rect([0, 3000], [0, 1500]), rect([3500, 4000], [0, 1500])],
}
/** Half of a square, under its diagonal from the floor at 0 to 2000 mm up at 2000 mm along. */
const DIAGONAL: FaceCover = {
  surface: regionSurface('diagonal'),
  pieces: [
    [
      { x: 0, y: 0 },
      { x: 2000, y: 0 },
      { x: 2000, y: 2000 },
    ],
  ],
}

const COVERS: readonly WallFaceCovers[] = [
  { wallId: 'south', side: 'left', covers: [PANEL, DADO] },
  { wallId: 'north', side: 'right', covers: [DIAGONAL] },
]

type Place = Parameters<typeof faceCoverAt>[1]

const onSouth = (alongMm: number, heightMm: number): Place => ({
  wallId: 'south',
  side: 'left',
  alongMm,
  heightMm,
})
const onNorth = (alongMm: number, heightMm: number): Place => ({
  wallId: 'north',
  side: 'right',
  alongMm,
  heightMm,
})

describe('the height that the plan shows the finish of a wall at', () => {
  it('is 1200 mm above the floor', () => {
    expect(PLAN_FINISH_HEIGHT_MM).toBe(1200)
  })
})

describe('crossingsAtHeight', () => {
  it('gives only the upper of two pieces that meet at the height', () => {
    const lower = rect([1000, 2000], [0, 1200])
    const upper = rect([1000, 2000], [1200, 2400])

    expect(crossingsAtHeight(lower, 1200)).toEqual([])
    expect(crossingsAtHeight(upper, 1200).sort()).toEqual([1000, 2000])
  })
})

describe('faceCoverAt', () => {
  it.each([
    ['the topmost cover where two hold the place', onSouth(1500, 1200), PANEL],
    ['the cover below beside the topmost one', onSouth(500, 1200), DADO],
    ['a cover by its second piece', onSouth(3750, 1200), DADO],
    ['the topmost cover above the one below', onSouth(1500, 2000), PANEL],
    ['a cover under its slanted edge', onNorth(1500, 500), DIAGONAL],
    ['a cover at the start of its piece', onSouth(1000, 1200), PANEL],
    ['a cover at the end of its piece', onSouth(2000, 1200), PANEL],
  ])('gives %s', (_, place, cover) => {
    expect(faceCoverAt(COVERS, place)).toEqual(cover)
  })

  it.each([
    ['above every piece', onSouth(500, 2000)],
    ['between two pieces', onSouth(3250, 1200)],
    ['past the last piece', onSouth(4500, 1200)],
    ['above a slanted edge, inside its bounds', onNorth(500, 1500)],
    ['on the other side of the wall', { ...onSouth(1500, 1200), side: 'right' as const }],
    ['on a wall with no cover', { ...onSouth(1500, 1200), wallId: 'east' }],
  ])('gives nothing %s', (_, place) => {
    expect(faceCoverAt(COVERS, place)).toBeUndefined()
  })
})
