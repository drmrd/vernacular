import * as THREE from 'three'
import { expect } from 'vitest'

/** What one object contributes to a scene comparison. */
interface ObjectSummary {
  worldMatrix: number[]
  geometry: Record<string, number[]> | null
  materials: MaterialSummary[]
}

interface MaterialSummary {
  type: string
  color: number | null
  opacity: number
  side: number
  hasMap: boolean
  polygonOffset: boolean
  polygonOffsetFactor: number
  polygonOffsetUnits: number
}

/** The draw state a mesh or line adds to its summary, on top of what every object contributes. */
interface DrawnSummary extends ObjectSummary {
  groups: THREE.BufferGeometry['groups']
  transparent: boolean[]
  renderOrder: number
  visible: boolean
}

type Drawn = THREE.Object3D & {
  geometry?: THREE.BufferGeometry
  material?: THREE.Material | THREE.Material[]
}

function summarizeMaterial(material: THREE.Material): MaterialSummary {
  const shaded = material as THREE.Material & { color?: THREE.Color; map?: THREE.Texture | null }
  return {
    type: material.type,
    color: shaded.color ? shaded.color.getHex() : null,
    opacity: material.opacity,
    side: material.side,
    hasMap: Boolean(shaded.map),
    polygonOffset: material.polygonOffset,
    polygonOffsetFactor: material.polygonOffsetFactor,
    polygonOffsetUnits: material.polygonOffsetUnits,
  }
}

function summarizeGeometry(geometry: THREE.BufferGeometry): Record<string, number[]> {
  const attributes = Object.fromEntries(
    Object.entries(geometry.attributes).map(([name, attribute]) => [
      name,
      Array.from({ length: attribute.count * attribute.itemSize }, (_, i) =>
        attribute.getComponent(Math.floor(i / attribute.itemSize), i % attribute.itemSize),
      ),
    ]),
  )
  return { ...attributes, index: geometry.index ? Array.from(geometry.index.array) : [] }
}

function materialsOf(object: Drawn): THREE.Material[] {
  return object.material === undefined ? [] : [object.material].flat()
}

function isDrawn(object: THREE.Object3D): boolean {
  const kind = object as { isMesh?: boolean; isLine?: boolean }
  return Boolean(kind.isMesh || kind.isLine)
}

function summarizeBase(object: THREE.Object3D): ObjectSummary {
  const drawn = object as Drawn
  return {
    worldMatrix: object.matrixWorld.toArray(),
    geometry: drawn.geometry ? summarizeGeometry(drawn.geometry) : null,
    materials: materialsOf(drawn).map(summarizeMaterial),
  }
}

function summarizeDrawn(object: Drawn): DrawnSummary {
  return {
    ...summarizeBase(object),
    groups: object.geometry?.groups.map((group) => ({ ...group })) ?? [],
    transparent: materialsOf(object).map((material) => material.transparent),
    renderOrder: object.renderOrder,
    visible: object.visible,
  }
}

function summarize(object: THREE.Object3D): ObjectSummary {
  return isDrawn(object) ? summarizeDrawn(object) : summarizeBase(object)
}

function isAnchor(object: THREE.Object3D): boolean {
  return object.userData.element !== undefined || object.name !== ''
}

function anchorKeyOf(object: THREE.Object3D): string {
  const element = object.userData.element as { kind: string; id: string } | undefined
  return element ? `element ${element.kind}:${element.id}` : `${object.type} ${object.name}`
}

/**
 * Keys every object of the scene. An object with an element or a floor name is keyed by that tag,
 * plus its place among the objects with the same tag (one wall split at a junction is two
 * objects of one element). Any other object is keyed by its path from the nearest tagged
 * ancestor, with its index among the untagged siblings of its type, so a missing object moves
 * no key outside its own subtree.
 */
function summariesByKey(root: THREE.Object3D): Map<string, ObjectSummary> {
  root.updateWorldMatrix(false, true)
  const tagCounts = new Map<string, number>()
  const summaries = new Map<string, ObjectSummary>()
  const visit = (object: THREE.Object3D, key: string): void => {
    summaries.set(key, summarize(object))
    const siblingCounts = new Map<string, number>()
    for (const child of object.children) {
      if (isAnchor(child)) {
        const tag = anchorKeyOf(child)
        const ordinal = tagCounts.get(tag) ?? 0
        tagCounts.set(tag, ordinal + 1)
        visit(child, `${tag} #${ordinal}`)
      } else {
        const index = siblingCounts.get(child.type) ?? 0
        siblingCounts.set(child.type, index + 1)
        visit(child, `${key} / ${child.type}[${index}]`)
      }
    }
  }
  visit(root, 'root')
  return summaries
}

/**
 * Asserts two scenes hold the same thing: the same objects, matched by `userData.element` (the
 * floor groups and the rest by name), each with equal geometry attributes, equal material
 * parameters (color, opacity, side, map presence, polygon offset), and equal world transforms.
 * A mesh or line also matches in groups, transparency, render order, and visibility.
 */
export function expectSameScene(actual: THREE.Object3D, expected: THREE.Object3D): void {
  const actualSummaries = summariesByKey(actual)
  const expectedSummaries = summariesByKey(expected)
  expect([...actualSummaries.keys()].sort()).toEqual([...expectedSummaries.keys()].sort())
  for (const [key, summary] of expectedSummaries) {
    expect(actualSummaries.get(key), key).toEqual(summary)
  }
}

function drawnSummariesOf(root: THREE.Object3D): DrawnSummary[] {
  root.updateWorldMatrix(false, true)
  const summaries: DrawnSummary[] = []
  root.traverse((object) => {
    if (isDrawn(object)) summaries.push(summarizeDrawn(object as Drawn))
  })
  return summaries
}

/**
 * Asserts two scenes draw the same meshes and lines in the same order, whatever tags and groups hold
 * them: equal count, then per mesh the world matrix, geometry attributes, index and groups, and
 * the material parameters (type, color, opacity, side, map presence, polygon offset,
 * transparency), render order, and visibility. Shadow flags are not compared.
 */
export function expectSameMeshes(actual: THREE.Object3D, expected: THREE.Object3D): void {
  const actualMeshes = drawnSummariesOf(actual)
  const expectedMeshes = drawnSummariesOf(expected)
  expect(actualMeshes).toHaveLength(expectedMeshes.length)
  expectedMeshes.forEach((summary, index) => {
    expect(actualMeshes[index], `drawn object ${index}`).toEqual(summary)
  })
}
