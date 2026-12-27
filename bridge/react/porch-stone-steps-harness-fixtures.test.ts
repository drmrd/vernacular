import { describe, expect, it } from 'vitest'
import type { PorchSceneNode, SceneGraph } from '../../core'
import { HARNESS_FIXTURES } from './harness-fixtures'

// The scene `porch-stone-steps`: a stone deck with a stone flight between sloped cheek walls on its
// south side and a stone flight between level ones on its east side.

const SCENE_KEY = 'porch-stone-steps'
const TREADS_PER_FLIGHT = 3
const WALLS_PER_FLIGHT = 2

function stonePorchNode(): PorchSceneNode {
  const scene = (HARNESS_FIXTURES as Record<string, SceneGraph | undefined>)[SCENE_KEY]
  expect(scene, `the ${SCENE_KEY} scene of HARNESS_FIXTURES`).toBeDefined()
  const [porch] = (scene as SceneGraph).elements.porch as PorchSceneNode[]
  expect(porch, `the porch of ${SCENE_KEY}`).toBeDefined()
  return porch as PorchSceneNode
}

const heightsOf = (line: readonly { height: number }[]) => line.map(({ height }) => height)

describe('the stone porch of the scene harness', () => {
  it('has a stone deck and two stone flights with a slab on each tread', () => {
    const { deck, flights } = stonePorchNode()

    expect(deck?.material).toBe('stone')
    expect(flights.map(({ material }) => material)).toEqual(['stone', 'stone'])
    expect(flights.map(({ treads }) => treads.length)).toEqual([
      TREADS_PER_FLIGHT,
      TREADS_PER_FLIGHT,
    ])
    expect(flights.every(({ treads }) => treads.every(({ slab }) => slab !== undefined))).toBe(true)
  })

  it('has walls that slope down on the south flight and stay level on the east flight', () => {
    const [south, east] = stonePorchNode().flights
    const southWalls = south?.cheekWalls ?? []
    const eastWalls = east?.cheekWalls ?? []

    expect(southWalls).toHaveLength(WALLS_PER_FLIGHT)
    expect(eastWalls).toHaveLength(WALLS_PER_FLIGHT)
    for (const { startFace } of southWalls) {
      const heights = heightsOf(startFace)
      expect(heights.at(-1)).toBeLessThan(heights[0] as number)
    }
    for (const { startFace } of eastWalls) expect(new Set(heightsOf(startFace)).size).toBe(1)
  })
})
