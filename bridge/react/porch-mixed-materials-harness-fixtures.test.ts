import { describe, expect, it } from 'vitest'
import type { PorchSceneNode, SceneGraph } from '../../core'
import { HARNESS_FIXTURES } from './harness-fixtures'

// The scene `porch-mixed-materials`: the stoop of `porch-stoop` with a masonry deck, a masonry flight
// on its south side, and a wood flight on its east side.

const SCENE_KEY = 'porch-mixed-materials'

function stoopIn(sceneKey: string): PorchSceneNode {
  const scene = (HARNESS_FIXTURES as Record<string, SceneGraph | undefined>)[sceneKey]
  expect(scene, `the ${sceneKey} scene of HARNESS_FIXTURES`).toBeDefined()
  const [stoop] = (scene as SceneGraph).elements.porch as PorchSceneNode[]
  expect(stoop, `the porch of ${sceneKey}`).toBeDefined()
  return stoop as PorchSceneNode
}

describe('the stoop of mixed materials of the scene harness', () => {
  it('has a masonry deck with aprons, which draw its base', () => {
    const stoop = stoopIn(SCENE_KEY)

    expect(stoop.deck?.material).toBe('masonry')
    expect(stoop.aprons.length).toBeGreaterThan(0)
  })

  it('has a masonry flight and a wood flight, each with treads to draw', () => {
    const flights = stoopIn(SCENE_KEY).flights

    expect(flights.map((flight) => flight.material)).toEqual(['masonry', 'wood'])
    expect(flights.every((flight) => flight.treads.length > 0)).toBe(true)
  })
})
