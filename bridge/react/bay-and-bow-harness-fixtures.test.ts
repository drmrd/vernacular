import { describe, expect, it } from 'vitest'
import { bayKind, nodesOf, type BaySceneNode } from '../../core'
import { HARNESS_FIXTURES } from './harness-fixtures'

const SCENE = HARNESS_FIXTURES['bay-and-bow']
const CANTED_FACETS = 3

function bays(): BaySceneNode[] {
  return nodesOf(SCENE, bayKind) as BaySceneNode[]
}

function bayOfType(type: string): BaySceneNode {
  const bay = bays().find((node) => node.values.type === type)
  expect(bay, type).toBeDefined()
  return bay as BaySceneNode
}

describe('the bay and bow house of the scene harness', () => {
  it('holds one canted bay and one bow window, each on its own wall, both drawn', () => {
    expect(
      bays()
        .map((node) => node.values.type)
        .sort(),
    ).toEqual(['bow-window', 'canted-bay'])
    expect(new Set(bays().map((node) => node.hostWallId)).size).toBe(2)
    expect(bays().every((node) => node.fits)).toBe(true)
  })

  it('gives the canted bay a head height, so the host wall stands over it', () => {
    const canted = bayOfType('canted-bay')

    expect(canted.values.headHeight).toBeGreaterThan(0)
    const host = SCENE.walls.find((wall) => wall.id === `wall:${canted.hostWallId}`)
    expect(host?.openStretches?.map((stretch) => stretch.headHeight)).toEqual([
      canted.values.headHeight,
    ])
  })

  it('builds a wall node and a window for each facet of both bays', () => {
    const bow = bayOfType('bow-window')
    const facets = CANTED_FACETS + (bow.values.segments ?? 0)

    expect(bow.values.segments).toBeGreaterThan(CANTED_FACETS)
    expect(SCENE.walls.filter((wall) => wall.element.kind === 'bay')).toHaveLength(facets)
    expect(SCENE.openings.filter((opening) => opening.element.kind === 'bay')).toHaveLength(facets)
  })
})
