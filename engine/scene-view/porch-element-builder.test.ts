import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { PORCH_KIND_ID } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildPorchDeck } from '../scene/porch-deck-builder'
import { meshesDrawnWith, samplePorchNode } from '../scene/porch-node-test-support'
import { buildPorchRailing } from '../scene/porch-railing-builder'
import { buildPorchSteps } from '../scene/porch-steps-builder'
import { buildPorchSupports } from '../scene/porch-support-builder'
import { buildPorchCover } from '../scene/porch-cover-builder'
import { materialNameOf, RecordingProvider } from '../scene/recording-provider-test-support'
import { paintOf } from '../scene/roof-node-test-support'
import { meshesOf } from '../scene/opening-motion-test-support'

import { floorContext, onlyObject, structureOf } from './element-builder-test-support'
import { porchBuilder } from './porch-element-builder'

const TALLER_PLATE_HEIGHT = 3300

describe('porchBuilder', () => {
  it('has the porch kind', () => {
    expect(porchBuilder.kind).toBe(PORCH_KIND_ID)
  })

  it('builds the deck, supports, railing, steps, and cover as five groups in that order', () => {
    const node = samplePorchNode()
    const materials = new NeutralMaterialProvider()
    const context = floorContext(materials)

    const object = onlyObject(porchBuilder.reconcile([node], context, undefined))

    const expected = [
      buildPorchDeck(node, materials),
      buildPorchSupports(node, materials),
      buildPorchRailing(node, materials),
      buildPorchSteps(node, materials),
      buildPorchCover(node, materials, context.paint),
    ]
    expect(object.children).toHaveLength(expected.length)
    object.children.forEach((group: THREE.Object3D, index) => {
      expect(meshesOf(group).length).toBeGreaterThan(0)
      expect(structureOf(group)).toEqual(structureOf(expected[index]!))
    })
  })

  it('draws the base of a wood deck with the finish of the trim that the paint holds', () => {
    const node = samplePorchNode()
    const context = {
      ...floorContext(new RecordingProvider()),
      paint: paintOf(node.surfaces.trim),
    }

    const object = onlyObject(porchBuilder.reconcile([node], context, undefined))

    const deck = object.children[0] as THREE.Group
    const [, ...base] = meshesOf(deck)
    expect(base.length).toBeGreaterThan(0)
    expect(meshesDrawnWith(deck, materialNameOf('trim', node.surfaces.trim))).toEqual(base)
  })

  it('draws each flight with the finish of the steps that the paint holds', () => {
    const node = samplePorchNode()
    const context = {
      ...floorContext(new RecordingProvider()),
      paint: paintOf(node.surfaces.steps),
    }

    const object = onlyObject(porchBuilder.reconcile([node], context, undefined))

    const steps = object.children[3] as THREE.Group
    const flights = meshesOf(steps)
    expect(flights.length).toBeGreaterThan(0)
    expect(meshesDrawnWith(steps, materialNameOf('decking', node.surfaces.steps))).toEqual(flights)
  })

  it('marks the object as the porch element and as the entity of that porch', () => {
    const context = floorContext(new NeutralMaterialProvider())

    const object = onlyObject(porchBuilder.reconcile([samplePorchNode()], context, undefined))

    expect(object.userData.element).toEqual({ kind: 'porch', id: 'porch-sample' })
    expect(object.userData.entityId).toBe('porch:porch-sample')
  })

  it('keeps the object of the same node object', () => {
    const node = samplePorchNode()
    const context = floorContext(new NeutralMaterialProvider())
    const previous = porchBuilder.reconcile([node], context, undefined)

    const next = porchBuilder.reconcile([node], context, previous)

    expect(onlyObject(next)).toBe(onlyObject(previous))
    expect(next.retired).toEqual([])
  })

  it('rebuilds the object of a new node object and retires the old one', () => {
    const context = floorContext(new NeutralMaterialProvider())
    const previous = porchBuilder.reconcile([samplePorchNode()], context, undefined)

    const next = porchBuilder.reconcile([samplePorchNode()], context, previous)

    expect(onlyObject(next)).not.toBe(onlyObject(previous))
    expect(next.retired).toEqual([onlyObject(previous)])
  })

  it('builds one object for each porch on the floor, in node order', () => {
    const nodes = [samplePorchNode({ id: 'porch-west' }), samplePorchNode({ id: 'porch-east' })]
    const context = floorContext(new NeutralMaterialProvider())

    const build = porchBuilder.reconcile(nodes, context, undefined)

    expect(build.group.children.map((child) => child.userData.entityId)).toEqual([
      'porch:porch-west',
      'porch:porch-east',
    ])
  })

  it('reports the largest top of the porches as its top', () => {
    const nodes = [
      samplePorchNode(),
      samplePorchNode({ id: 'tall', plateHeight: TALLER_PLATE_HEIGHT }),
    ]
    const context = floorContext(new NeutralMaterialProvider())

    const build = porchBuilder.reconcile(nodes, context, undefined)

    expect(nodes[1]!.top).toBeGreaterThan(nodes[0]!.top)
    expect(build.top).toBe(nodes[1]!.top)
  })
})
