import { describe, expect, it } from 'vitest'
import { createElementKindRegistry, type ElementRef, type ElementSceneNode } from '../../core'
import { testElementKind } from '../../core/elements/element-kind-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { nodeForFloor, singleSelectedElement } from './selected-element'

const kindA = testElementKind({ id: 'alpha' })
const kindB = testElementKind({ id: 'beta' })
const kinds = createElementKindRegistry([kindA, kindB])

function nodeOf(kind: string, id: string, floorId = 'floor-1'): ElementSceneNode {
  return { id: `${kind}:${id}:${floorId}`, kind, element: { kind, id }, floorId }
}

function refOf(kind: string, id: string): ElementRef {
  return { kind, id }
}

describe('singleSelectedElement', () => {
  it('gives the element, its kind, and its one node for a selection of one', () => {
    const node = nodeOf('alpha', 'a1')
    const graph = sceneGraph({ elements: { alpha: [node, nodeOf('alpha', 'a2')] } })

    const result = singleSelectedElement([refOf('alpha', 'a1')], graph, kinds)

    expect(result).toEqual({ element: refOf('alpha', 'a1'), kind: kindA, nodes: [node] })
  })

  it('gives every node of an element that has a node on two floors', () => {
    const first = nodeOf('alpha', 'a1', 'floor-1')
    const second = nodeOf('alpha', 'a1', 'floor-2')
    const graph = sceneGraph({ elements: { alpha: [first, nodeOf('alpha', 'a2'), second] } })

    const result = singleSelectedElement([refOf('alpha', 'a1')], graph, kinds)

    expect(result?.nodes).toEqual([first, second])
  })

  it('gives null for an empty selection', () => {
    const graph = sceneGraph({ elements: { alpha: [nodeOf('alpha', 'a1')] } })

    expect(singleSelectedElement([], graph, kinds)).toBeNull()
  })

  it('gives null for a selection of two', () => {
    const graph = sceneGraph({
      elements: { alpha: [nodeOf('alpha', 'a1'), nodeOf('alpha', 'a2')] },
    })

    const result = singleSelectedElement([refOf('alpha', 'a1'), refOf('alpha', 'a2')], graph, kinds)

    expect(result).toBeNull()
  })

  it('gives null when no kind of the registry has the id of the reference', () => {
    const graph = sceneGraph({ elements: { gamma: [nodeOf('gamma', 'g1')] } })

    expect(singleSelectedElement([refOf('gamma', 'g1')], graph, kinds)).toBeNull()
  })

  it('gives null when the graph holds no node of the element', () => {
    const graph = sceneGraph({ elements: { alpha: [nodeOf('alpha', 'a2')] } })

    expect(singleSelectedElement([refOf('alpha', 'a1')], graph, kinds)).toBeNull()
  })

  it('gives no node of another kind with the same id', () => {
    const own = nodeOf('alpha', 'same')
    const graph = sceneGraph({ elements: { alpha: [own], beta: [nodeOf('beta', 'same')] } })

    const result = singleSelectedElement([refOf('alpha', 'same')], graph, kinds)

    expect(result?.nodes).toEqual([own])
  })
})

describe('nodeForFloor', () => {
  it('picks the node on the given floor', () => {
    const first = nodeOf('alpha', 'a1', 'floor-1')
    const second = nodeOf('alpha', 'a1', 'floor-2')

    expect(nodeForFloor([first, second], 'floor-2')).toBe(second)
  })

  it('picks the first node when none is on the given floor', () => {
    const first = nodeOf('alpha', 'a1', 'floor-1')
    const second = nodeOf('alpha', 'a1', 'floor-2')

    expect(nodeForFloor([first, second], 'floor-3')).toBe(first)
    expect(nodeForFloor([first, second], null)).toBe(first)
  })
})
