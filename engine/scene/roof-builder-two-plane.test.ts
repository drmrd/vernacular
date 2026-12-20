import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  createFloor,
  roofSceneNode,
  surfaceKey,
  type Project,
  type RoofPlaneNode,
  type RoofSceneNode,
  type SurfaceRef,
} from '../../core'
import {
  gambrelRoof,
  mansardDeckRoof,
  mansardRoof,
} from '../../core/roof/two-plane-roof-samples-test-support'
import type { MaterialProvider, SurfaceRole } from '../materials/material-provider'

import { buildRoofPlanes } from './roof-builder'
import { paintOf } from './roof-node-test-support'
import { meshesOf } from './wall-test-support'

const NO_PAINT: Project['paint'] = undefined
const LOWER_PLANE_COUNT = 4
const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })

/** Names each material by the role and surface it was asked for. */
class RecordingProvider implements MaterialProvider {
  material(role: SurfaceRole, ref?: SurfaceRef): THREE.Material {
    return new THREE.MeshBasicMaterial({
      name: `${role}|${ref === undefined ? '' : surfaceKey(ref)}`,
    })
  }

  placement(): undefined {
    return undefined
  }
}

const nameOf = (mesh: THREE.Mesh): string => (mesh.material as THREE.Material).name

const meshOfSurface = (group: THREE.Group, surface: SurfaceRef): THREE.Mesh => {
  const mesh = meshesOf(group).find(
    (candidate) => surfaceKey(candidate.userData.surface as SurfaceRef) === surfaceKey(surface),
  )
  if (mesh === undefined) throw new Error(`no mesh for ${surfaceKey(surface)}`)
  return mesh
}

const deckOf = (node: RoofSceneNode): RoofPlaneNode => {
  const decks = node.planes.filter((plane) => plane.deck === true)
  if (decks.length !== 1) throw new Error(`expected one deck plane, found ${decks.length}`)
  return decks[0] as RoofPlaneNode
}

describe('the planes of a decked mansard in the scene', () => {
  const node = roofSceneNode(mansardDeckRoof(), floor)

  it('become one mesh for the deck and one for each lower plane, each carrying its surface', () => {
    const group = buildRoofPlanes(node, new RecordingProvider(), NO_PAINT)

    expect(node.planes).toHaveLength(LOWER_PLANE_COUNT + 1)
    expect(meshesOf(group)).toHaveLength(LOWER_PLANE_COUNT + 1)
    const decks = meshesOf(group).filter(
      (mesh) => (mesh.userData.surface as SurfaceRef).kind === 'roof-deck',
    )
    expect(decks).toHaveLength(1)
    expect(decks[0]?.userData.surface).toEqual(deckOf(node).surface)
  })

  it('draws the deck with the finish of its own and the lower planes with the finish of the roof', () => {
    const deck = deckOf(node)
    const paint = paintOf(deck.fallbackSurface, deck.surface)

    const group = buildRoofPlanes(node, new RecordingProvider(), paint)

    expect(nameOf(meshOfSurface(group, deck.surface))).toBe(`roofing|${surfaceKey(deck.surface)}`)
    for (const plane of node.planes.filter((candidate) => candidate.deck !== true)) {
      expect(nameOf(meshOfSurface(group, plane.surface))).toBe(
        `roofing|${surfaceKey(plane.fallbackSurface)}`,
      )
    }
  })

  it('draws the deck with the finish of the whole roof when only the whole roof has one', () => {
    const deck = deckOf(node)

    const group = buildRoofPlanes(node, new RecordingProvider(), paintOf(deck.fallbackSurface))

    expect(nameOf(meshOfSurface(group, deck.surface))).toBe(
      `roofing|${surfaceKey(deck.fallbackSurface)}`,
    )
  })

  it('lays the deck level, at one height above the plate', () => {
    const group = buildRoofPlanes(node, new RecordingProvider(), NO_PAINT)

    const position = meshOfSurface(group, deckOf(node).surface).geometry.getAttribute('position')
    const heights = new Set(
      Array.from({ length: position.count }, (_, corner) => Math.round(position.getY(corner))),
    )
    expect(heights.size).toBe(1)
  })
})

describe('the upper planes of a mansard and a gambrel in the scene', () => {
  it('become a mesh for each plane that an upper finish reaches without touching the lower plane of its edge', () => {
    for (const roof of [mansardRoof(), gambrelRoof()]) {
      const node = roofSceneNode(roof, floor)
      const upper = node.planes.find((plane) => plane.tier === 1)
      expect(upper, roof.id).toBeDefined()
      const lower = node.planes.find(
        (plane) => plane.edgeId === upper?.edgeId && plane.tier === undefined,
      )

      const group = buildRoofPlanes(node, new RecordingProvider(), paintOf(upper!.surface))

      expect(meshesOf(group)).toHaveLength(node.planes.length)
      expect(nameOf(meshOfSurface(group, upper!.surface))).toBe(
        `roofing|${surfaceKey(upper!.surface)}`,
      )
      expect(nameOf(meshOfSurface(group, lower!.surface))).toBe(
        `roofing|${surfaceKey(lower!.surface)}`,
      )
    }
  })
})
