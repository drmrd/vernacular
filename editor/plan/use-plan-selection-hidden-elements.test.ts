import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'

import { createSelectionStore } from '../../bridge'
import {
  createFloor,
  porchSceneNode,
  roofSceneNode,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
} from '../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { VIEWPORT, buildCanvas, clickAt, dragMarquee } from './plan-selection-test-support'
import { usePlanSelection } from './use-plan-selection'

afterEach(cleanup)

// A 10 m by 6 m hip roof whose eave runs from -400 to 10400 and from -400 to 6400.
const roof = roofSceneNode(
  sampleRoof(HIP_KINDS),
  createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 }),
)
const porch = porchSceneNode(samplePorch(), {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
})

const ROOF_HIDDEN: ReadonlySet<string> = new Set([roof.id])

// VIEWPORT flips y about 4000, so a world point (x, y) is the screen point (x, 4000 - y).
const SOUTH_EAVE_ON_SCREEN: Point = { x: 5000, y: 4400 }
const PORCH_DECK_ON_SCREEN: Point = { x: 3000, y: 2800 }

// A right-to-left drag over world x 4900 to 5100 and y -500 to -300, which crosses the eave.
const CROSSING_THE_SOUTH_EAVE = { from: { x: 5100, y: 4500 }, to: { x: 4900, y: 4300 } }

const roomUnderTheEave: RoomSceneNode = sceneNode<RoomSceneNode>({
  id: 'room:a',
  kind: 'room',
  floorId: 'g',
  polygon: [
    { x: -1000, y: -1000 },
    { x: 11000, y: -1000 },
    { x: 11000, y: 7000 },
    { x: -1000, y: 7000 },
  ],
  area: 0,
  clearPolygon: [
    { x: -1000, y: -1000 },
    { x: 11000, y: -1000 },
    { x: 11000, y: 7000 },
    { x: -1000, y: 7000 },
  ],
})

function planOver(graph: SceneGraph, hiddenNodeIds: ReadonlySet<string>) {
  const selection = createSelectionStore()
  const plan = renderHook(() =>
    usePlanSelection({
      graph,
      selection,
      tool: 'select',
      viewport: VIEWPORT,
      setViewport: () => {},
      hiddenNodeIds,
    }),
  )
  return { selection, plan }
}

describe('usePlanSelection with undrawn elements', () => {
  it('selects the roof at its eave while its lines are drawn', () => {
    const { selection, plan } = planOver(sceneGraph({ elements: { roof: [roof] } }), new Set())

    clickAt(plan, buildCanvas(), SOUTH_EAVE_ON_SCREEN)

    expect(selection.getSelectedIds()).toEqual(new Set([roof.id]))
  })

  it('selects nothing at the eave of a roof whose lines are hidden', () => {
    const { selection, plan } = planOver(sceneGraph({ elements: { roof: [roof] } }), ROOF_HIDDEN)

    clickAt(plan, buildCanvas(), SOUTH_EAVE_ON_SCREEN)

    expect(selection.getSelectedIds()).toEqual(new Set())
  })

  it('selects the room under the eave of a roof whose lines are hidden', () => {
    const graph = sceneGraph({ rooms: [roomUnderTheEave], elements: { roof: [roof] } })
    const { selection, plan } = planOver(graph, ROOF_HIDDEN)

    clickAt(plan, buildCanvas(), SOUTH_EAVE_ON_SCREEN)

    expect(selection.getSelectedIds()).toEqual(new Set(['room:a']))
  })

  it('still selects a porch on its deck while the roof lines are hidden', () => {
    const graph = sceneGraph({ elements: { roof: [roof], porch: [porch] } })
    const { selection, plan } = planOver(graph, ROOF_HIDDEN)

    clickAt(plan, buildCanvas(), PORCH_DECK_ON_SCREEN)

    expect(selection.getSelectedIds()).toEqual(new Set([`porch:${porch.element.id}`]))
  })

  it('takes the roof in a marquee that crosses its eave while its lines are drawn', () => {
    const { selection, plan } = planOver(sceneGraph({ elements: { roof: [roof] } }), new Set())

    dragMarquee(plan, buildCanvas(), CROSSING_THE_SOUTH_EAVE)

    expect(selection.getSelectedIds()).toEqual(new Set([roof.id]))
  })

  it('leaves a roof whose lines are hidden out of a marquee that crosses its eave', () => {
    const { selection, plan } = planOver(sceneGraph({ elements: { roof: [roof] } }), ROOF_HIDDEN)

    dragMarquee(plan, buildCanvas(), CROSSING_THE_SOUTH_EAVE)

    expect(selection.getSelectedIds()).toEqual(new Set())
  })
})
