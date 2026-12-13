import { describe, expect, it } from 'vitest'
import { resolveMarqueeSelection } from './marquee-selection'
import type { PlanBounds } from '../../core'
import {
  BUILTIN_ELEMENT_KINDS,
  elementKey,
  linePath,
  type ChimneySceneNode,
  type ElementRef,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

const WALL_THICKNESS_MM = 114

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

function scene(walls: WallSceneNode[]): SceneGraph {
  return sceneGraph({
    nodes: [],
    walls,
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

function stackOn(floorId: string): ChimneySceneNode {
  return {
    id: `chimney:stack:${floorId}`,
    kind: 'chimney',
    element: { kind: 'chimney', id: 'stack' },
    chimneyId: 'stack',
    floorId,
    corners: [
      { x: 400, y: 400 },
      { x: 600, y: 400 },
      { x: 600, y: 600 },
      { x: 400, y: 600 },
    ],
    bottom: 0,
    top: 6000,
    surface: { kind: 'chimney', chimneyId: 'stack' },
    roofOver: false,
  }
}

function keysOf(elements: readonly ElementRef[]): string[] {
  return elements.map(elementKey)
}

const rect: PlanBounds = { min: { x: 0, y: 0 }, max: { x: 1000, y: 1000 } }
function selectables(scene: SceneGraph) {
  return { graph: scene, kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set<string>() }
}

const graph = scene([
  wall('wall:inside', { x: 100, y: 100 }, { x: 900, y: 900 }),
  wall('wall:straddling', { x: 500, y: 500 }, { x: 1500, y: 500 }),
])

describe('resolveMarqueeSelection', () => {
  it('replaces the standing selection with the window result', () => {
    const result = resolveMarqueeSelection(selectables(graph), refsOf('wall:other'), {
      rect,
      mode: 'window',
      operation: 'replace',
    })

    expect(keysOf(result)).toEqual(['wall:inside'])
  })

  it('adds the window result to the standing selection without duplicating', () => {
    const result = resolveMarqueeSelection(
      selectables(graph),
      refsOf('wall:other', 'wall:inside'),
      {
        rect,
        mode: 'window',
        operation: 'add',
      },
    )

    expect(new Set(keysOf(result))).toEqual(new Set(['wall:other', 'wall:inside']))
    expect(result).toHaveLength(2)
  })

  it('subtracts the window result from the standing selection', () => {
    const result = resolveMarqueeSelection(
      selectables(graph),
      refsOf('wall:other', 'wall:inside'),
      {
        rect,
        mode: 'window',
        operation: 'subtract',
      },
    )

    expect(result).toEqual([{ kind: 'wall', id: 'other' }])
  })

  it('grabs merely-crossing entities under the crossing mode', () => {
    const result = resolveMarqueeSelection(selectables(graph), [], {
      rect,
      mode: 'crossing',
      operation: 'replace',
    })

    expect(new Set(keysOf(result))).toEqual(new Set(['wall:inside', 'wall:straddling']))
  })

  it('takes a stack that stands on two floors once when it replaces the selection', () => {
    const stacks = sceneGraph({ elements: { chimney: [stackOn('g'), stackOn('u')] } })

    const result = resolveMarqueeSelection(selectables(stacks), [], {
      rect,
      mode: 'window',
      operation: 'replace',
    })

    expect(keysOf(result)).toEqual(['chimney:stack'])
  })

  it('folds a stack into a selection that already holds it once, by key', () => {
    const stacks = sceneGraph({ elements: { chimney: [stackOn('g'), stackOn('u')] } })

    const result = resolveMarqueeSelection(selectables(stacks), refsOf('chimney:stack'), {
      rect,
      mode: 'window',
      operation: 'add',
    })

    expect(result).toEqual([{ kind: 'chimney', id: 'stack' }])
  })

  it('subtracts a stack from the standing selection by key', () => {
    const stacks = sceneGraph({ elements: { chimney: [stackOn('g'), stackOn('u')] } })

    const result = resolveMarqueeSelection(
      selectables(stacks),
      refsOf('chimney:stack', 'wall:other'),
      { rect, mode: 'crossing', operation: 'subtract' },
    )

    expect(result).toEqual([{ kind: 'wall', id: 'other' }])
  })
})

function refsOf(...keys: string[]): ElementRef[] {
  return keys.map(elementRefOf)
}
