import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'

import { elementKey } from '../../core'
import { fakeMaterials, floorContext, namedObject, thingNode } from './element-builder-test-support'
import type { ThingNode } from './element-builder-test-support'
import { perNodeBuilder } from './per-node-builder'

function firstChild(children: readonly THREE.Object3D[]): THREE.Object3D {
  const [child] = children
  if (child === undefined) throw new Error('expected a built object')
  return child
}

function counting() {
  const build = vi.fn((node: ThingNode) => namedObject(node.id))
  return { build, builder: perNodeBuilder<ThingNode>({ kind: 'thing', build }) }
}

describe('perNodeBuilder', () => {
  it('builds each node once on a first reconcile and groups the objects in node order', () => {
    const { build, builder } = counting()
    const result = builder.reconcile([thingNode('a'), thingNode('b')], floorContext(), undefined)

    expect(build).toHaveBeenCalledTimes(2)
    expect(result.group.children.map((child) => child.name)).toEqual(['a', 'b'])
    expect(result.retired).toEqual([])
  })

  it('keeps the object of an unchanged node, builds a replaced one, and retires the old object', () => {
    const { build, builder } = counting()
    const context = floorContext()
    const a = thingNode('a')
    const first = builder.reconcile([a, thingNode('b')], context, undefined)
    const [objectA, objectB] = first.group.children

    const second = builder.reconcile([a, thingNode('b')], context, first)

    expect(build).toHaveBeenCalledTimes(3)
    expect(second.group.children[0]).toBe(objectA)
    expect(second.group.children[1]).not.toBe(objectB)
    expect(second.retired).toEqual([objectB])
  })

  it('keeps the built object of a new node object that the same function accepts', () => {
    const build = vi.fn((node: ThingNode) => namedObject(node.id))
    const same = vi.fn((previous: ThingNode, next: ThingNode) => previous.height === next.height)
    const builder = perNodeBuilder<ThingNode>({ kind: 'thing', build, same })
    const context = floorContext()
    const first = builder.reconcile([thingNode('a', 1)], context, undefined)

    const second = builder.reconcile([thingNode('a', 1)], context, first)

    expect(build).toHaveBeenCalledTimes(1)
    expect(second.group.children[0]).toBe(first.group.children[0])
    expect(second.retired).toEqual([])
  })

  it('rebuilds a node that the same function rejects', () => {
    const build = vi.fn((node: ThingNode) => namedObject(node.id))
    const same = (previous: ThingNode, next: ThingNode) => previous.height === next.height
    const builder = perNodeBuilder<ThingNode>({ kind: 'thing', build, same })
    const context = floorContext()
    const first = builder.reconcile([thingNode('a', 1)], context, undefined)

    const second = builder.reconcile([thingNode('a', 2)], context, first)

    expect(build).toHaveBeenCalledTimes(2)
    expect(second.retired).toEqual([first.group.children[0]])
  })

  it('retires the object of a node that left the list and drops it from the group', () => {
    const { builder } = counting()
    const context = floorContext()
    const a = thingNode('a')
    const first = builder.reconcile([a, thingNode('b')], context, undefined)
    const objectB = first.group.children[1]

    const second = builder.reconcile([a], context, first)

    expect(second.retired).toEqual([objectB])
    expect(second.group.children).not.toContain(objectB)
  })

  it('reorders the children without building when the same nodes come in a new order', () => {
    const { build, builder } = counting()
    const context = floorContext()
    const [a, b] = [thingNode('a'), thingNode('b')]
    const first = builder.reconcile([a, b], context, undefined)

    const second = builder.reconcile([b, a], context, first)

    expect(build).toHaveBeenCalledTimes(2)
    expect(second.group.children.map((child) => child.name)).toEqual(['b', 'a'])
  })

  it('returns the previous build itself when every node is reused in the same order', () => {
    const { builder } = counting()
    const context = floorContext()
    const nodes = [thingNode('a'), thingNode('b')]
    const first = builder.reconcile(nodes, context, undefined)

    expect(builder.reconcile(nodes, context, first)).toBe(first)
  })

  it('reuses nothing when the materials differ from those of the previous build', () => {
    const { build, builder } = counting()
    const nodes = [thingNode('a'), thingNode('b')]
    const first = builder.reconcile(nodes, floorContext(fakeMaterials()), undefined)

    const second = builder.reconcile(nodes, floorContext(fakeMaterials()), first)

    expect(build).toHaveBeenCalledTimes(4)
    expect(second.retired).toEqual([...first.group.children])
  })
})

describe('perNodeBuilder stamp', () => {
  function stamped(initial: string) {
    const state = { stamp: initial }
    const build = vi.fn((node: ThingNode) => namedObject(node.id))
    const same = vi.fn(() => true)
    const builder = perNodeBuilder<ThingNode>({
      kind: 'thing',
      build,
      same,
      stamp: () => state.stamp,
    })
    return { state, build, same, builder }
  }

  it('rebuilds the same node object when its stamp changed', () => {
    const { state, builder } = stamped('loading')
    const context = floorContext()
    const node = thingNode('a')
    const first = builder.reconcile([node], context, undefined)

    state.stamp = 'ready'
    const second = builder.reconcile([node], context, first)

    expect(second.group.children[0]).not.toBe(first.group.children[0])
    expect(second.retired).toEqual([...first.group.children])
  })

  it('rebuilds a new node object that the same function accepts when its stamp changed', () => {
    const { state, build, builder } = stamped('loading')
    const context = floorContext()
    const first = builder.reconcile([thingNode('a')], context, undefined)

    state.stamp = 'ready'
    const second = builder.reconcile([thingNode('a')], context, first)

    expect(build).toHaveBeenCalledTimes(2)
    expect(second.group.children[0]).not.toBe(first.group.children[0])
    expect(second.retired).toEqual([...first.group.children])
  })

  it('reuses the object of the same node object when its stamp is equal', () => {
    const { build, builder } = stamped('loading')
    const context = floorContext()
    const node = thingNode('a')
    const first = builder.reconcile([node], context, undefined)

    const second = builder.reconcile([node], context, first)

    expect(build).toHaveBeenCalledTimes(1)
    expect(second.group.children[0]).toBe(first.group.children[0])
    expect(second.retired).toEqual([])
  })

  it('does not ask the same function when the node is the same object', () => {
    const { same, builder } = stamped('loading')
    const context = floorContext()
    const node = thingNode('a')
    const first = builder.reconcile([node], context, undefined)

    const second = builder.reconcile([node], context, first)

    expect(same).not.toHaveBeenCalled()
    expect(second.group.children[0]).toBe(first.group.children[0])
  })

  it('keeps the stamps of two independent chains on one node object apart', () => {
    const { state, build, builder } = stamped('loading')
    const context = floorContext()
    const node = thingNode('a')
    const chainA = builder.reconcile([node], context, undefined)
    state.stamp = 'ready'
    const chainB = builder.reconcile([node], context, undefined)

    const nextA = builder.reconcile([node], context, chainA)
    const nextB = builder.reconcile([node], context, chainB)

    expect(build).toHaveBeenCalledTimes(3)
    expect(nextA.group.children[0]).not.toBe(chainA.group.children[0])
    expect(nextB).toBe(chainB)
  })
})

describe('perNodeBuilder results', () => {
  it('reports the largest top among the nodes', () => {
    const builder = perNodeBuilder<ThingNode>({
      kind: 'thing',
      build: (node) => namedObject(node.id),
      top: (node) => node.height,
    })

    const result = builder.reconcile(
      [thingNode('a', 300), thingNode('b', 900), thingNode('c', 500)],
      floorContext(),
      undefined,
    )

    expect(result.top).toBe(900)
  })

  it('reports a top of zero with no top function or no node', () => {
    const { builder } = counting()
    const withTop = perNodeBuilder<ThingNode>({
      kind: 'thing',
      build: (node) => namedObject(node.id),
      top: (node) => node.height,
    })

    expect(builder.reconcile([thingNode('a', 700)], floorContext(), undefined).top).toBe(0)
    expect(withTop.reconcile([], floorContext(), undefined).top).toBe(0)
  })

  it('tags each built object with its element and defaults the entity id to the element key', () => {
    const { builder } = counting()
    const node = thingNode('a')

    const object = firstChild(builder.reconcile([node], floorContext(), undefined).group.children)

    expect(object.userData.element).toEqual(node.element)
    expect(object.userData.entityId).toBe(elementKey(node.element))
  })

  it('keeps an entity id that the build function set', () => {
    const builder = perNodeBuilder<ThingNode>({
      kind: 'thing',
      build: () => {
        const object = new THREE.Group()
        object.userData.entityId = 'custom-id'
        return object
      },
    })

    const object = firstChild(
      builder.reconcile([thingNode('a')], floorContext(), undefined).group.children,
    )

    expect(object.userData.entityId).toBe('custom-id')
  })

  it('returns an empty group and retires every previous object for an empty node list', () => {
    const { builder } = counting()
    const context = floorContext()
    const first = builder.reconcile([thingNode('a'), thingNode('b')], context, undefined)

    const second = builder.reconcile([], context, first)

    expect(second.group.children).toEqual([])
    expect(second.retired).toEqual([...first.group.children])
  })
})
