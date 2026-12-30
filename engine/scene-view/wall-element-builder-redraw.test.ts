import { describe, expect, it } from 'vitest'

import { linePath, type WallSceneNode } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { floorContext } from './element-builder-test-support'
import { wallBuilder } from './wall-element-builder'
import { floorWalls, SECOND_WALL_Y, WALL_LENGTH } from './wall-element-builder-test-support'

/** Level roofing over the whole length of the second wall. */
function roofingAt(height: number): NonNullable<WallSceneNode['topCut']> {
  const [south, north] = [SECOND_WALL_Y - 100, SECOND_WALL_Y + 100]
  return [
    [
      { x: 0, y: south, height },
      { x: WALL_LENGTH, y: south, height },
      { x: WALL_LENGTH, y: north, height },
      { x: 0, y: north, height },
    ],
  ]
}

describe('wallBuilder and a changed wall node', () => {
  it('returns the previous build when only the roofs over the stones of a wall differ', () => {
    const materials = new NeutralMaterialProvider()
    const [first, second] = floorWalls()
    const under = (height: number) => ({ ...second, roofBelowTop: [roofingAt(height)] })
    const plain = wallBuilder.reconcile([first, second], floorContext(materials), undefined)

    const lowered = wallBuilder.reconcile([first, under(2300)], floorContext(materials), plain)
    const lower = wallBuilder.reconcile([first, under(2200)], floorContext(materials), lowered)

    expect(lowered).toBe(plain)
    expect(lower).toBe(plain)
  })

  it.each<[string, Partial<WallSceneNode>]>([
    ['is thicker', { thickness: 300 }],
    ['gets a cut top', { topCut: roofingAt(2200) }],
    [
      'gets a new path',
      { path: linePath({ x: 0, y: SECOND_WALL_Y }, { x: 3000, y: SECOND_WALL_Y }) },
    ],
    ['is taller', { height: 3000 }],
    ['gets a construction profile', { constructionProfile: 'solid-masonry-brick' }],
    ['is opened by a bay', { openStretches: [{ from: 1000, to: 2000 }] }],
    ['stands for another element', { element: { kind: 'wall', id: 'w9' } }],
    ['becomes a facet of a bay', { hostWallId: 'w1' }],
  ])('rebuilds the whole group and retires the old one when a wall %s', (_name, change) => {
    const materials = new NeutralMaterialProvider()
    const [first, second] = floorWalls()
    const previous = wallBuilder.reconcile([first, second], floorContext(materials), undefined)

    const next = wallBuilder.reconcile(
      [first, { ...second, ...change }],
      floorContext(materials),
      previous,
    )

    expect(next.group).not.toBe(previous.group)
    expect(next.retired).toContain(previous.group)
  })
})
