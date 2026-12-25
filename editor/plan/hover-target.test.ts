import { describe, it, expect } from 'vitest'
import { DEFAULT_HIT_TOLERANCE_MM } from './hit-test'
import { hoverTarget } from './hover-target'
import {
  BUILTIN_ELEMENT_KINDS,
  elementKey,
  linePath,
  type ChimneySceneNode,
  type OpeningSceneNode,
  type RoomSceneNode,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import type { PlanSelectables } from './plan-hit-test'

const WALL_THICKNESS_MM = 114
const OPENING_WIDTH_MM = 800
const STACK_HALF_SIDE_MM = 150

function wall(
  id: string,
  start: { x: number; y: number },
  end: { x: number; y: number },
): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id,
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: WALL_THICKNESS_MM,
  })
}

function room(id: string, polygon: { x: number; y: number }[]): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id,
    kind: 'room',
    floorId: 'g',
    polygon,
    area: 0,
    clearPolygon: polygon,
  })
}

function opening(id: string, center: { x: number; y: number }): OpeningSceneNode {
  return sceneNode<OpeningSceneNode>({
    id,
    kind: 'opening',
    floorId: 'g',
    type: 'single-swing-door',
    center,
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width: OPENING_WIDTH_MM,
    height: 2032,
    sillHeight: 0,
    hostThickness: WALL_THICKNESS_MM,
    orientation: { hinge: 'start', facing: 'positive' },
  })
}

function stack(): ChimneySceneNode {
  const h = STACK_HALF_SIDE_MM
  return {
    id: 'chimney:stack:g',
    kind: 'chimney',
    element: { kind: 'chimney', id: 'stack' },
    chimneyId: 'stack',
    floorId: 'g',
    corners: [
      { x: 3000 - h, y: 3000 - h },
      { x: 3000 + h, y: 3000 - h },
      { x: 3000 + h, y: 3000 + h },
      { x: 3000 - h, y: 3000 + h },
    ],
    bottom: 0,
    top: 6000,
    surface: { kind: 'chimney', chimneyId: 'stack' },
    roofOver: false,
  }
}

function selectablesOf(graph: SceneGraph): PlanSelectables {
  return { graph, kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set() }
}

const NO_SELECTION: ReadonlySet<string> = new Set<string>()

function pickAt(world: { x: number; y: number }) {
  return { world, catchMm: DEFAULT_HIT_TOLERANCE_MM }
}

describe('hoverTarget', () => {
  it('returns the element under the point when nothing is selected', () => {
    const graph = sceneGraph({ walls: [wall('wall:a', { x: 0, y: 0 }, { x: 1000, y: 0 })] })

    expect(hoverTarget(selectablesOf(graph), pickAt({ x: 500, y: 0 }), NO_SELECTION)).toEqual({
      kind: 'wall',
      id: 'a',
    })
  })

  it('returns null over empty space', () => {
    const graph = sceneGraph({ walls: [wall('wall:a', { x: 0, y: 0 }, { x: 1000, y: 0 })] })

    expect(hoverTarget(selectablesOf(graph), pickAt({ x: 500, y: 5000 }), NO_SELECTION)).toBeNull()
  })

  it('returns null when the element under the point is already selected', () => {
    const graph = sceneGraph({ walls: [wall('wall:a', { x: 0, y: 0 }, { x: 1000, y: 0 })] })

    expect(
      hoverTarget(selectablesOf(graph), pickAt({ x: 500, y: 0 }), new Set(['wall:a'])),
    ).toBeNull()
  })

  it('returns null over a stack whose key is already selected', () => {
    const node = stack()
    const graph = sceneGraph({ elements: { chimney: [node] } })

    expect(
      hoverTarget(
        selectablesOf(graph),
        pickAt({ x: 3000, y: 3000 }),
        new Set([elementKey(node.element)]),
      ),
    ).toBeNull()
  })

  it('returns a stack that is not selected', () => {
    const graph = sceneGraph({ elements: { chimney: [stack()] } })

    expect(hoverTarget(selectablesOf(graph), pickAt({ x: 3000, y: 3000 }), NO_SELECTION)).toEqual({
      kind: 'chimney',
      id: 'stack',
    })
  })

  it('honors the pick order, returning the opening over the room beneath it', () => {
    const graph = sceneGraph({
      walls: [wall('wall:host', { x: 0, y: 0 }, { x: 2000, y: 0 })],
      rooms: [
        room('room:a', [
          { x: 0, y: 0 },
          { x: 2000, y: 0 },
          { x: 2000, y: 2000 },
          { x: 0, y: 2000 },
        ]),
      ],
      openings: [opening('opening:o1', { x: 1000, y: 0 })],
    })

    expect(hoverTarget(selectablesOf(graph), pickAt({ x: 1000, y: 0 }), NO_SELECTION)).toEqual({
      kind: 'opening',
      id: 'o1',
    })
  })
})
