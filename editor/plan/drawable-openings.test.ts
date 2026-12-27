import { describe, expect, it } from 'vitest'
import {
  openingStoneBoxes,
  openingStoneChoice,
  type OpeningSceneNode,
  type OpeningStoneChoice,
  type OpeningStoneState,
} from '../../core'
import { BOTH_PARTS, PLAIN_SITE, WINDOW } from '../../core/scene/opening-stone-boxes-test-support'
import { toDrawableOpenings } from './drawable-openings'
import { SILL_OUTLINE } from './opening-sill-test-support'
import { sceneNode } from '../../core/scene/scene-node-test-support'

function openingNode(type: string): OpeningSceneNode {
  return sceneNode<OpeningSceneNode>({
    id: 'opening:a',
    kind: 'opening',
    floorId: 'f',
    type,
    center: { x: 0, y: 0 },
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width: 700,
    height: 1400,
    sillHeight: 800,
    hostThickness: 114,
    orientation: { hinge: 'start', facing: 'positive' },
  })
}

describe('toDrawableOpenings', () => {
  it('resolves the head shape from the element type void contour', () => {
    const [drawable] = toDrawableOpenings([openingNode('round-top-window')], new Set())

    expect(drawable?.head).toBe('round')
  })
})

const LINTEL_ONLY = openingStoneChoice({ ...WINDOW, sill: { kind: 'none' } }, true)

function stonesOfTheWindow(choice: OpeningStoneChoice): Map<string, OpeningStoneState> {
  const stones = openingStoneBoxes(WINDOW, choice, PLAIN_SITE)
  return new Map([[WINDOW.id, { side: PLAIN_SITE.side, masonry: true, choice, stones }]])
}

describe('toDrawableOpenings with the stones of the openings', () => {
  it('gives only the window that has a sill stone the outline of that stone', () => {
    const other = { ...WINDOW, id: 'other', center: { x: 5000, y: 0 } }

    const drawables = toDrawableOpenings([WINDOW, other], new Set(), stonesOfTheWindow(BOTH_PARTS))

    expect(drawables[0]?.sill).toEqual(SILL_OUTLINE)
    expect(drawables[1]).not.toHaveProperty('sill')
  })

  it('draws no sill for a window that has a lintel stone only', () => {
    const [drawable] = toDrawableOpenings([WINDOW], new Set(), stonesOfTheWindow(LINTEL_ONLY))

    expect(drawable).not.toHaveProperty('sill')
  })

  it('draws no sill when it is given no stones', () => {
    const [drawable] = toDrawableOpenings([WINDOW], new Set())

    expect(drawable).not.toHaveProperty('sill')
  })
})
