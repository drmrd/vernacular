import { describe, expect, it } from 'vitest'

import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { createFloor, createOpening, createWall } from '../model/factories'
import { openingFill, type OpeningFillPart } from './opening-fill'
import { openingPartMotion } from './opening-motion'
import { openingNode, slideMotionOf } from './opening-motion-test-support'
import { deriveOpeningNode, deriveSceneGraph, type OpeningSceneNode } from './scene-graph'

const WALL_TOP = 2438
const TALL_WALL = 3000
const SILL = 900
/** A window this high on a sill of 900 has its head at 2700, above a wall of 2438. */
const HEIGHT_PAST_THE_TOP = 1800
const DOUBLE_HUNG = 'double-hung-window'

interface Window {
  readonly type: string
  readonly sillHeight: number
  readonly height: number
}

const tallWindow = (type: string): Window => ({
  type,
  sillHeight: SILL,
  height: HEIGHT_PAST_THE_TOP,
})

/** The node of `window` in a wall whose top is `wallTop` above the floor. */
function nodeUnder(wallTop: number, window: Window): OpeningSceneNode {
  const wall = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'w', thickness: 114 })
  const floor = createFloor('Ground', { id: 'g', walls: [wall], defaultCeilingHeight: wallTop })
  const opening = createOpening({ ...window, width: 900, hostWallId: 'w', position: 2000 })
  return deriveOpeningNode(floor, opening, wall)
}

const partsUnder = (wallTop: number, window: Window) => openingFill(nodeUnder(wallTop, window))

/** `parts` with what stands above `top` taken off, and nothing else moved. */
const cutAt = (parts: readonly OpeningFillPart[], top: number): OpeningFillPart[] =>
  parts
    .filter((part) => part.up.min < top)
    .map((part) => ({ ...part, up: { min: part.up.min, max: Math.min(part.up.max, top) } }))

const highestOf = (parts: readonly OpeningFillPart[]) => Math.max(...parts.map(({ up }) => up.max))

describe('the parts of a window whose head is above the top of its wall', () => {
  // At 2640 the wall ends at the underside of the head rail, which is then not built.
  it.each([
    ['picture-window', WALL_TOP],
    ['picture-window', 2640],
    [DOUBLE_HUNG, WALL_TOP],
    [DOUBLE_HUNG, 2640],
  ])('are cut at the top for a %s under %i mm, with no head rail', (type, wallTop) => {
    const uncut = partsUnder(TALL_WALL, tallWindow(type))

    const parts = partsUnder(wallTop, tallWindow(type))

    expect(parts).toHaveLength(uncut.length - 1)
    expect(parts).toEqual(cutAt(uncut, wallTop))
  })

  it.each([WALL_TOP, 2500])('are none for a sill at %i mm under a wall of 2438', (sillHeight) => {
    const window = { type: 'picture-window', sillHeight, height: 600 }

    expect(partsUnder(WALL_TOP, window)).toEqual([])
  })

  it('end at the top of the wall for a window on a facet of a bay', () => {
    const storyTop = 1800
    const floor = houseFloor([southBay()], { defaultCeilingHeight: storyTop })
    const { openings } = deriveSceneGraph(houseProject(floor))
    const facetWindows = openings.filter((node) => node.hostWallId?.startsWith('bay:'))

    expect(facetWindows.map((node) => highestOf(openingFill(node)))).toEqual([
      storyTop,
      storyTop,
      storyTop,
    ])
  })
})

describe('the parts of an opening that ends at or below the top of its wall', () => {
  it.each([
    ['at', WALL_TOP - SILL],
    ['below', 1200],
  ])('are those of a taller wall with the head %s the top', (_, height) => {
    const window = { type: DOUBLE_HUNG, sillHeight: SILL, height }

    expect(partsUnder(WALL_TOP, window)).toEqual(partsUnder(TALL_WALL, window))
  })

  it('have no limit on a hand-built node that carries no wall height', () => {
    const node = openingNode(DOUBLE_HUNG, 5000)

    expect(highestOf(openingFill(node))).toBe(node.sillHeight + 5000)
    expect(slideMotionOf(openingPartMotion(DOUBLE_HUNG, node, 'lower')).travel.y).toBe(2470)
  })
})

describe('the sashes of a hung window under the top of its wall', () => {
  const travelOf = (node: OpeningSceneNode, sash: 'lower' | 'upper') =>
    slideMotionOf(openingPartMotion(DOUBLE_HUNG, node, sash)).travel.y

  // The meeting rail of an 1800 mm window tops out 930 above the sill, so the full rise is 870.
  it.each([
    { wallTop: TALL_WALL, lower: 870, upper: -870 },
    { wallTop: WALL_TOP, lower: 608, upper: -870 },
    { wallTop: 1500, lower: 0, upper: -870 },
  ])('travel $lower up and $upper down under $wallTop mm', ({ wallTop, lower, upper }) => {
    const node = nodeUnder(wallTop, tallWindow(DOUBLE_HUNG))

    expect({ lower: travelOf(node, 'lower'), upper: travelOf(node, 'upper') }).toEqual({
      lower,
      upper,
    })
  })
})

describe('the hinge of an awning window under the top of its wall', () => {
  const AWNING = 'awning-window'
  // The head of this window is 2100 above the floor.
  const window = { type: AWNING, sillHeight: 1500, height: 600 }
  const hingeAt = (y: number) => ({ kind: 'hinge', edge: 'head', pivot: { y } })

  it.each([
    { wallTop: 2000, pivot: 2000 },
    { wallTop: WALL_TOP, pivot: 2100 },
  ])('is $pivot mm up under a wall of $wallTop mm', ({ wallTop, pivot }) => {
    const node = nodeUnder(wallTop, window)

    expect(openingPartMotion(AWNING, node, 'primary')).toMatchObject(hingeAt(pivot))
  })

  it('is at the head on a hand-built node that carries no wall height', () => {
    const node = { ...openingNode(AWNING, window.height), sillHeight: window.sillHeight }

    expect(openingPartMotion(AWNING, node, 'primary')).toMatchObject(hingeAt(2100))
  })
})
