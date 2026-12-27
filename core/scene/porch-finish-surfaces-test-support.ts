import { porchFinishSurfaces, surfaceKey, type PorchSurfaceRef } from '../index'
import { createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import { SAMPLE_PORCH_CONTEXT } from '../porch/porch-samples-test-support'
import type { PorchFinishSurfaces } from './porch-finish-surfaces'
import { porchSceneNode, type PorchSceneNode } from './porch-scene-node'

const floor = createFloor('Ground', { id: 'floor-1', ...SAMPLE_PORCH_CONTEXT.floor })

export function nodeOf(porch: Porch, gradeElevation = SAMPLE_PORCH_CONTEXT.gradeElevation) {
  return porchSceneNode(porch, { floor, gradeElevation })
}

/** Says of the surfaces with these keys, and of no other, that they have a finish of their own. */
export function finishOn(...keys: string[]) {
  return (surface: PorchSurfaceRef) => keys.includes(surfaceKey(surface))
}

/** Every list of `porchFinishSurfaces`, under its own name, as the keys of its surfaces. */
export function keysOf(porch: Porch, node: PorchSceneNode = nodeOf(porch), hasFinish = finishOn()) {
  const lists: [string, readonly PorchSurfaceRef[]][] = Object.entries(
    porchFinishSurfaces(porch, node, hasFinish),
  )
  const keyed = lists.map(([name, surfaces]) => [name, surfaces.map(surfaceKey)])
  return Object.fromEntries(keyed) as Record<keyof PorchFinishSurfaces, string[]>
}
