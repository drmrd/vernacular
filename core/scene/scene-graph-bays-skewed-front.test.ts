import { describe, expect, it } from 'vitest'
import {
  HOUSE_CLEAR_AREA_MM2,
  expectPoint,
  expectRing,
  houseFloor,
  houseProject,
} from '../bay/bay-house-test-support'
import { SKEWED_BOX, SKEWED_CANTED } from '../bay/bay-two-depths-face-test-support'
import { pathEnd, pathStart } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import type { Point } from '../model/types'
import { bayNodesOfHouse } from './bay-scene-node-test-support'
import { deriveSceneGraph } from './scene-graph'

const HEAD_HEIGHT_MM = 2200

const CASES = [
  {
    ...SKEWED_BOX,
    corners: [
      { x: 3100, y: 0 },
      { x: 3100, y: -600 },
      { x: 4900, y: -625 },
      { x: 4900, y: 0 },
    ],
    gainMm2: 1_010_613,
    windowWidths: [300, 1500.17, 325],
  },
  {
    ...SKEWED_CANTED,
    corners: [
      { x: 2800, y: 0 },
      { x: 3400, y: -600 },
      { x: 4500, y: -700 },
      { x: 5200, y: 0 },
    ],
    gainMm2: 1_099_285,
    windowWidths: [548.53, 804.54, 689.95],
  },
]

function graphWith(bay: Bay) {
  return deriveSceneGraph(houseProject(houseFloor([bay])))
}

/** The ring of the house at the centerlines, with the corners of the bay in its south wall. */
function roomRingWith([first, second, third, last]: readonly Point[]): Point[] {
  return [
    { x: 0, y: 0 },
    first!,
    second!,
    third!,
    last!,
    { x: 8000, y: 0 },
    { x: 8000, y: 6000 },
    { x: 0, y: 6000 },
  ]
}

describe.each(CASES)('the scene of $name', ({ bay, corners, gainMm2, windowWidths }) => {
  it('gives the room the floor behind the slanted front', () => {
    const [room] = graphWith(bay).rooms

    expect(room?.area).toBeCloseTo(HOUSE_CLEAR_AREA_MM2 + gainMm2, -1)
    expectRing(room?.polygon ?? [], roomRingWith(corners))
  })

  it('gives the bay node the outline on the four corners', () => {
    const [node] = bayNodesOfHouse(bay)

    expectRing(node?.outline ?? [], corners)
  })

  it('stands the facet walls on the corners and opens the host wall between the outer two', () => {
    const { walls } = graphWith(bay)
    const facets = walls.filter(({ id }) => id.startsWith('wall:bay:'))

    expect(facets).toHaveLength(3)
    facets.forEach((facet, index) => {
      expectPoint(pathStart(facet.path), corners[index]!)
      expectPoint(pathEnd(facet.path), corners[index + 1]!)
    })
    expect(walls.find(({ id }) => id === 'wall:south')?.openStretches).toEqual([
      { from: corners[0]!.x, to: corners[3]!.x },
    ])
  })

  it('fits each facet window to the length of its facet', () => {
    const windows = graphWith(bay).openings

    expect(windows).toHaveLength(windowWidths.length)
    windows.forEach((window, index) => {
      expect(window.width).toBeCloseTo(windowWidths[index]!, 1)
    })
  })
})

describe('the host wall of a skewed box bay with a head height', () => {
  it('is open between the corners of the bay up to the head height', () => {
    const { walls } = graphWith({ ...SKEWED_BOX.bay, headHeight: HEAD_HEIGHT_MM })

    expect(walls.find(({ id }) => id === 'wall:south')?.openStretches).toEqual([
      { from: 3100, to: 4900, headHeight: HEAD_HEIGHT_MM },
    ])
  })
})
