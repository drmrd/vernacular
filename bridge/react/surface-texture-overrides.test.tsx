import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import {
  createEmptyProject,
  createFloor,
  createSceneGraphDeriver,
  patternTreatment,
  surfaceKey,
  surfaceRefsByRole,
  type AssetReference,
  type SceneGraph,
  type SurfaceTextureRole,
} from '../../core'
import { partitionedWalls, RIGHT_MM } from './partitioned-floor-test-support'
import {
  SurfaceTextureOverridesProvider,
  overrideAssignments,
  useSurfaceTextureOverrides,
} from './surface-texture-overrides'

afterEach(cleanup)

const texture: AssetReference = { scope: 'pack:bricks@1.0.0', contentHash: 'sha256-bricks' }

function partitionedGraph(): SceneGraph {
  const project = createEmptyProject({
    name: 'Overrides',
    units: 'metric',
    period: 'period',
    appVersion: '0',
  })
  project.floors.push(createFloor('Ground', { id: 'g', walls: partitionedWalls(RIGHT_MM) }))
  return createSceneGraphDeriver()(project)
}

function keysOf(role: SurfaceTextureRole, graph: SceneGraph): string[] {
  return surfaceRefsByRole(graph)[role].map(surfaceKey).sort()
}

describe('overrideAssignments', () => {
  it.each(['exterior', 'interior', 'floor', 'ceiling'] as const)(
    'an override gives every %s surface the mapped texture',
    (role) => {
      const graph = partitionedGraph()

      const assignments = overrideAssignments(graph, { [role]: texture }, {})

      const expected = keysOf(role, graph)
      expect(expected.length).toBeGreaterThan(0)
      expect(Object.keys(assignments).sort()).toEqual(expected)
      expect(Object.values(assignments)).toEqual(expected.map(() => ({ texture, rotationDeg: 0 })))
    },
  )

  it('a surface with a document finish keeps it over an override', () => {
    const graph = partitionedGraph()
    const [finished, ...others] = keysOf('exterior', graph)
    const paint = { [finished ?? '']: patternTreatment('stripes', 100, []) }

    const assignments = overrideAssignments(graph, { exterior: texture }, paint)

    expect(finished).toBeDefined()
    expect(Object.keys(assignments).sort()).toEqual(others)
  })

  it('with no override it assigns nothing', () => {
    expect(overrideAssignments(partitionedGraph(), undefined, {})).toEqual({})
  })
})

describe('the surface texture overrides context', () => {
  it('hands the roles of its provider to a descendant, and none without one', () => {
    const roles = { floor: texture }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <SurfaceTextureOverridesProvider roles={roles}>{children}</SurfaceTextureOverridesProvider>
    )

    const provided = renderHook(() => useSurfaceTextureOverrides(), { wrapper })
    const bare = renderHook(() => useSurfaceTextureOverrides())

    expect(provided.result.current).toBe(roles)
    expect(bare.result.current).toBeUndefined()
  })
})
