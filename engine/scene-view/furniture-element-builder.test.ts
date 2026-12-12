import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { FurnitureSceneNode, SceneNode } from '../../core'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { chairNode, floorContext, onlyObject, structureOf } from './element-builder-test-support'
import { SKIP_EDGE_OVERLAY, type FloorBuildContext } from './element-builder'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { buildFloorBuild } from './floor-build'
import { furnitureBuilder, type FurnitureModelLookup } from './furniture-element-builder'

type LookupEntry = ReturnType<FurnitureModelLookup['get']>

const MODEL_SIZE = 1000
const GROUND_FLOOR: SceneNode = { id: 'floor:floor-1', kind: 'floor', name: 'Ground', elevation: 0 }

function modelTemplate(): THREE.Object3D {
  return new THREE.Mesh(new THREE.BoxGeometry(MODEL_SIZE, MODEL_SIZE, MODEL_SIZE))
}

function lookupOf(entry: LookupEntry): FurnitureModelLookup {
  return { get: () => entry }
}

const readyEntry = (): LookupEntry => ({ status: 'ready', template: modelTemplate() })
const failedEntry = (): LookupEntry => ({ status: 'failed' })
const loadingEntry = (): LookupEntry => ({ status: 'loading' })

const MATERIALS = new NeutralMaterialProvider()

function contextWith(models: FurnitureModelLookup | undefined): FloorBuildContext {
  return { ...floorContext(MATERIALS), models }
}

function referenceObject(node: FurnitureSceneNode, entry: LookupEntry): THREE.Object3D {
  const build = buildFloorBuild({
    floorNode: GROUND_FLOOR,
    paint: {},
    images: {},
    readySignature: '',
    graph: sceneGraph({ nodes: [GROUND_FLOOR], furniture: [node] }),
    builders: BUILTIN_ELEMENT_BUILDERS,
    view: {},
    prev: undefined,
    models: lookupOf(entry),
  })
  const built = build.kinds.get('furniture')?.group.children[0]
  if (built === undefined) throw new Error('expected a furniture object for the node')
  return built
}

function builtObject(models: FurnitureModelLookup | undefined): THREE.Object3D {
  return onlyObject(furnitureBuilder.reconcile([chairNode()], contextWith(models), undefined))
}

describe('furnitureBuilder', () => {
  it('has the furniture kind', () => {
    expect(furnitureBuilder.kind).toBe('furniture')
  })

  it.each([
    ['the model once it is ready', readyEntry],
    ['the failed box when its model failed to load', failedEntry],
    ['the loading box while its model loads', loadingEntry],
  ])('builds what the floor build gives for %s', (_state, entry) => {
    const built = builtObject(lookupOf(entry()))

    expect(structureOf(built)).toEqual(structureOf(referenceObject(chairNode(), entry())))
  })

  it('builds the plain box when there is no model lookup', () => {
    const built = builtObject(undefined)

    expect(structureOf(built)).toEqual(structureOf(referenceObject(chairNode(), undefined)))
  })

  it('tells the loading box from the failed box and the plain box', () => {
    const names = (models: FurnitureModelLookup | undefined) =>
      structureOf(builtObject(models)).flatMap((part) => part.materialNames)

    const [plain, loading, failed] = [
      names(undefined),
      names(lookupOf(loadingEntry())),
      names(lookupOf(failedEntry())),
    ]

    expect(new Set([plain.join(), loading.join(), failed.join()]).size).toBe(3)
  })

  it('keeps the object of the same node in the same state', () => {
    const context = contextWith(lookupOf(loadingEntry()))
    const chair = chairNode()
    const previous = furnitureBuilder.reconcile([chair], context, undefined)

    const next = furnitureBuilder.reconcile(
      [chair],
      contextWith(lookupOf(loadingEntry())),
      previous,
    )

    expect(onlyObject(next)).toBe(onlyObject(previous))
    expect(next.retired).toEqual([])
  })

  it('rebuilds the object when its model becomes ready and retires the loading box', () => {
    const chair = chairNode()
    const previous = furnitureBuilder.reconcile(
      [chair],
      contextWith(lookupOf(loadingEntry())),
      undefined,
    )

    const next = furnitureBuilder.reconcile([chair], contextWith(lookupOf(readyEntry())), previous)

    expect(onlyObject(next)).not.toBe(onlyObject(previous))
    expect(next.retired).toEqual([onlyObject(previous)])
    expect(structureOf(onlyObject(next))).toEqual(
      structureOf(referenceObject(chairNode(), readyEntry())),
    )
  })

  it('keeps each chain its own appearance when two chains share one node object', () => {
    const chair = chairNode()
    const chainA = furnitureBuilder.reconcile(
      [chair],
      contextWith(lookupOf(loadingEntry())),
      undefined,
    )
    furnitureBuilder.reconcile([chair], contextWith(lookupOf(readyEntry())), undefined)

    const nextA = furnitureBuilder.reconcile([chair], contextWith(lookupOf(readyEntry())), chainA)

    expect(onlyObject(nextA)).not.toBe(onlyObject(chainA))
    expect(nextA.retired).toEqual([onlyObject(chainA)])
    expect(structureOf(onlyObject(nextA))).toEqual(
      structureOf(referenceObject(chairNode(), readyEntry())),
    )
  })

  it('keeps the loading box of a chain that reconciles again with a loading lookup', () => {
    const chair = chairNode()
    const chainA = furnitureBuilder.reconcile(
      [chair],
      contextWith(lookupOf(loadingEntry())),
      undefined,
    )
    furnitureBuilder.reconcile([chair], contextWith(lookupOf(readyEntry())), undefined)

    const nextA = furnitureBuilder.reconcile([chair], contextWith(lookupOf(loadingEntry())), chainA)

    expect(onlyObject(nextA)).toBe(onlyObject(chainA))
    expect(nextA.retired).toEqual([])
  })

  it('rebuilds the object when its model fails to load', () => {
    const chair = chairNode()
    const previous = furnitureBuilder.reconcile(
      [chair],
      contextWith(lookupOf(loadingEntry())),
      undefined,
    )

    const next = furnitureBuilder.reconcile([chair], contextWith(lookupOf(failedEntry())), previous)

    expect(onlyObject(next)).not.toBe(onlyObject(previous))
    expect(next.retired).toEqual([onlyObject(previous)])
  })

  it('marks a loaded model to skip the edge overlay and leaves a massing box unmarked', () => {
    const marked = [builtObject(lookupOf(readyEntry()))]
    const unmarked = [
      builtObject(lookupOf(failedEntry())),
      builtObject(lookupOf(loadingEntry())),
      builtObject(undefined),
    ]

    expect(marked.map((object) => object.userData[SKIP_EDGE_OVERLAY])).toEqual([true])
    expect(unmarked.map((object) => object.userData[SKIP_EDGE_OVERLAY])).not.toContain(true)
  })

  it('has a top of 0', () => {
    const context = contextWith(lookupOf(readyEntry()))

    expect(furnitureBuilder.reconcile([chairNode()], context, undefined).top).toBe(0)
  })
})
