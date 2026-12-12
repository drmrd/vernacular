import { describe, it, expect } from 'vitest'
import { BUILTIN_ELEMENT_BUILDERS, buildFloorBuild } from '../../engine'
import { buildFramedScene } from '../../engine'
import { groundFloorGraph, groundFloorNode } from './one-wall-graph-test-support'
import { colorFromHex, solidTreatment, surfaceKey } from '../../core'
import type { RoomSceneNode, SceneGraph } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

const FLOOR_ID = 'g'
const PAINT_HEX = '#aa5500'

const room: RoomSceneNode = sceneNode<RoomSceneNode>({
  id: 'room:r1',
  kind: 'room',
  floorId: FLOOR_ID,
  polygon: [
    { x: 0, y: 0 },
    { x: 2000, y: 0 },
    { x: 2000, y: 2000 },
    { x: 0, y: 2000 },
  ],
  clearPolygon: [
    { x: 60, y: 60 },
    { x: 1940, y: 60 },
    { x: 1940, y: 1940 },
    { x: 60, y: 1940 },
  ],
  area: 1880 * 1880,
  ceilingHeight: 2400,
})

const paintedGraph: SceneGraph = sceneGraph({ ...groundFloorGraph(), rooms: [room] })
const paint = {
  [surfaceKey({ kind: 'floor', floorId: FLOOR_ID })]: solidTreatment(
    colorFromHex(PAINT_HEX),
    'matte',
  ),
}

// Structural so the bridge test does not import three.
function floorTopHexOf(root: unknown): string | undefined {
  let topHex: string | undefined
  ;(root as { traverse(cb: (object: unknown) => void): void }).traverse((object) => {
    const mesh = object as { material?: unknown }
    if (!Array.isArray(mesh.material)) {
      return
    }
    const top = (mesh.material as { name: string; color: { getHexString(): string } }[]).find(
      (material) => material.name === 'top',
    )
    if (top !== undefined) {
      topHex = top.color.getHexString()
    }
  })
  return topHex
}

describe('the material provider a scene build makes', () => {
  it('shows a painted floor in exactly its paint color when a floor is built fresh', () => {
    const floorNode = { ...groundFloorNode(), id: `floor:${FLOOR_ID}` }

    const build = buildFloorBuild({
      floorNode,
      paint,
      images: {},
      readySignature: '',
      graph: paintedGraph,
      builders: BUILTIN_ELEMENT_BUILDERS,
      view: {},
      prev: undefined,
      models: { get: () => undefined },
    })

    const group = build.kinds.get('room')?.group
    expect(floorTopHexOf(group)).toBe('aa5500')
  })

  it('shows a painted floor in exactly its paint color when a framed scene is built', () => {
    const { root } = buildFramedScene(paintedGraph, paint)

    expect(floorTopHexOf(root)).toBe('aa5500')
  })
})
