import { describe, expect, it } from 'vitest'
import { Mesh, sceneOnce } from '../../engine/testing'

import { surfaceKey, type SurfaceRef } from '../../core'
import type { Porch } from '../../core/model/porch'
import { PORCH_GUTTER, withPorchGutters } from '../../core/porch/porch-gutter-samples-test-support'
import {
  entryBayPorch,
  wrapAroundPorch,
} from '../../core/porch/porch-inside-corner-samples-test-support'
import {
  SAMPLE_PORCH_CONTEXT,
  porchWithFlightsOnTwoSides,
  porchWithGable,
  porchWithoutRoof,
  samplePorch,
  stoop,
} from '../../core/porch/porch-samples-test-support'
import { keysOf, nodeOf } from '../../core/scene/porch-finish-surfaces-test-support'
import type { PorchSceneNode } from '../../core/scene/porch-scene-node'
import { sceneGraph } from '../../core/scene/scene-node-test-support'

// The Finish section offers what `porchFinishSurfaces` lists, so a surface that a click reaches and
// the lists lack cannot be chosen there (ADR-0301).

const FLOOR_NODE = {
  id: 'floor:floor-1',
  kind: 'floor' as const,
  name: 'Ground',
  elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
}

/** The surface of each mesh that the scene of the porch draws, which is what a click on it picks. */
function surfacesAClickReaches(node: PorchSceneNode): string[] {
  const { root } = sceneOnce(sceneGraph({ nodes: [FLOOR_NODE], elements: { porch: [node] } }))
  const reached = new Set<string>()
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const surface = object.userData.surface as SurfaceRef | undefined
    if (surface !== undefined) reached.add(surfaceKey(surface))
  })
  return [...reached]
}

const STEPS = 'porch-part:porch-sample:steps'
const FRONT_FLIGHT = `${STEPS}:front-steps`
const SIDE_FLIGHT = `${STEPS}:side-steps`
const SOUTH_PLANE = 'porch-roof:porch-sample:south'
const FLAT_TOPPED_MANSARD = {
  pitch: 3,
  overhang: 60,
  profile: { breaks: [{ height: 600, pitchAbove: 0 }] },
}

// Each porch with the surfaces that it is here for, so that a porch which stops drawing them fails.
const PORCHES: [string, Porch, string[]][] = [
  ['the sample porch', samplePorch(), [FRONT_FLIGHT, SOUTH_PLANE, 'porch-ceiling:porch-sample']],
  ['a wood stoop', stoop(), [FRONT_FLIGHT]],
  ['a masonry stoop', { ...stoop(), deckMaterial: 'masonry' }, [FRONT_FLIGHT]],
  ['a porch with no roof', porchWithoutRoof(), ['porch-part:porch-sample:trim']],
  [
    'a porch with two flights and a gutter',
    withPorchGutters(porchWithFlightsOnTwoSides(), { south: PORCH_GUTTER }),
    [FRONT_FLIGHT, SIDE_FLIGHT, 'porch-gutter:porch-sample'],
  ],
  ['a porch with a gable', porchWithGable(samplePorch(), 'east'), [SOUTH_PLANE]],
  [
    'a mansard with a flat top',
    samplePorch({ roof: FLAT_TOPPED_MANSARD }),
    [SOUTH_PLANE, 'porch-roof-deck:porch-sample'],
  ],
  ['the wrap-around porch', wrapAroundPorch(), ['porch-roof:porch-wrap-around:west']],
  ['the entry bay porch', entryBayPorch(), ['porch-roof:porch-entry-bay:bay-front']],
]

describe('the finish lists of a porch', () => {
  it.each(PORCHES)('hold every surface that a click can reach on %s', (_on, porch, drawn) => {
    const node = nodeOf(porch)
    const listed = new Set(Object.values(keysOf(porch, node)).flat())

    const reached = surfacesAClickReaches(node)

    const base = `porch-part:${porch.id}:base`
    expect(reached).toEqual(expect.arrayContaining([base, ...drawn]))
    expect(reached.filter((key) => !listed.has(key))).toStrictEqual([])
  })
})
