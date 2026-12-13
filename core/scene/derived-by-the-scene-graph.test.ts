import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../model/factories'
import { derivedByTheSceneGraph } from './derived-by-the-scene-graph'
import type { WallSceneNode } from './scene-graph'

const context = { planGeometry: [] }

function emptyProject() {
  return createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
}

describe('derivedByTheSceneGraph', () => {
  it('gives the same empty array on every call, whatever the project', () => {
    const derive = derivedByTheSceneGraph<WallSceneNode>()
    const first = derive(emptyProject(), context)

    expect(first).toEqual([])
    expect(derive(emptyProject(), context)).toBe(first)
    expect(derivedByTheSceneGraph<WallSceneNode>()(emptyProject(), context)).toBe(first)
  })
})
