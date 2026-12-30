/* eslint-disable no-magic-numbers -- the places and sizes of the sample window and its stones */
import { expect } from 'vitest'
import { openingStoneBoxes, openingStoneChoice } from '../index'
import type { OpeningStone, OpeningStoneChoice, OpeningStoneSite } from '../index'
import type { SillOrLintelPart } from '../registries/sills-and-lintels'
import type { OpeningSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

export const WINDOW = sceneNode<OpeningSceneNode>({
  id: 'window',
  kind: 'opening',
  floorId: 'floor-1',
  type: 'double-hung-window',
  center: { x: 3000, y: 0 },
  along: { x: 1, y: 0 },
  normal: { x: 0, y: 1 },
  width: 1000,
  height: 1200,
  sillHeight: 900,
  hostThickness: 100,
  orientation: { hinge: 'start', facing: 'positive' },
  hostWallId: 'south',
})

export const BOTH_PARTS = openingStoneChoice(WINDOW, true)
export const SILL_ONLY = openingStoneChoice({ ...WINDOW, lintel: { kind: 'none' } }, true)

export const PLAIN_SITE: OpeningStoneSite = {
  side: 'right',
  reach: { min: -3000, max: 3000 },
  topMm: 2438,
  neighbors: [],
}

export type Extent = readonly [number, number]

interface Box {
  along: Extent
  up: Extent
  across: Extent
}

export const SILL: Box = { along: [-550, 550], up: [765, 900], across: [-90, -50] }
export const LINTEL: Box = { along: [-600, 600], up: [2100, 2303], across: [-70, -50] }
export const PLAIN = { sill: SILL, lintel: LINTEL }

export interface Case {
  name: string
  opening?: Partial<OpeningSceneNode>
  choice?: OpeningStoneChoice
  site?: Partial<OpeningStoneSite>
  /** The expected stones; a part that is absent here is not in the result. */
  sill?: Box
  lintel?: Box
}

/** An opening of the same wall, like the window except for `changes`, at `along` from it. */
export function neighbor(along: number, changes: Partial<OpeningSceneNode> = {}): OpeningSceneNode {
  return { ...WINDOW, id: `neighbor-${along}`, center: { x: 3000 + along, y: 0 }, ...changes }
}

export function beside(...neighbors: OpeningSceneNode[]): Partial<OpeningStoneSite> {
  return { neighbors }
}

export function between(sill: Extent, lintel: Extent): Pick<Case, 'sill' | 'lintel'> {
  return { sill: { ...SILL, along: sill }, lintel: { ...LINTEL, along: lintel } }
}

function closeExtent([min, max]: Extent) {
  return { min: expect.closeTo(min) as number, max: expect.closeTo(max) as number }
}

function closeStone(part: SillOrLintelPart, box: Box): OpeningStone {
  return {
    part,
    along: closeExtent(box.along),
    up: closeExtent(box.up),
    across: closeExtent(box.across),
  }
}

/** The stones a case expects, the sill first. */
export function expectedStones({ sill, lintel }: Pick<Case, 'sill' | 'lintel'>): OpeningStone[] {
  return [
    ...(sill ? [closeStone('sill', sill)] : []),
    ...(lintel ? [closeStone('lintel', lintel)] : []),
  ]
}

/** Shapes the stones of the window as the case changes it, and compares them with the case. */
export function expectStonesOfCase(stoneCase: Case): void {
  const { opening, choice = BOTH_PARTS, site } = stoneCase

  const stones = openingStoneBoxes({ ...WINDOW, ...opening }, choice, { ...PLAIN_SITE, ...site })

  expect(stones).toEqual(expectedStones(stoneCase))
}
