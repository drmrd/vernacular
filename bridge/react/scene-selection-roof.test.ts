import { describe, it, expect } from 'vitest'
import { PerspectiveCamera, Raycaster, sceneOnce } from '../../engine/testing'

import { createFloor, planToWorld, roofSceneNode } from '../../core'
import { GABLE_KINDS, HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { commitSelectionAt } from './scene-selection'
import { centerClick, pickIn, stubCanvas } from './scene-pick-test-support'
import type { Point, RoofSceneNode, SurfaceRef } from '../../core'
import { sceneGraph } from '../../core/scene/scene-node-test-support'

// A click on a roof in the 3D view decides the paint scope (ADR-0271): the first click on a roof
// targets the whole roof, and a click on a plane of the roof that is already selected targets
// that plane alone. Each click is the canvas center, looking straight down at a plan point.

const FLOOR = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })
const OVERHEAD = 12000
const NEIGHBOR_OFFSET = 20000
const SOUTH_SLOPE: Point = { x: 5000, y: 1000 }

const roofNamed = (id: string, offset = 0): RoofSceneNode =>
  roofSceneNode(
    sampleRoof(HIP_KINDS, {
      id,
      outline: sampleRoof().outline.map((edge) => ({
        ...edge,
        start: { x: edge.start.x + offset, y: edge.start.y },
      })),
    }),
    FLOOR,
  )

const first = roofNamed('roof-first')
const neighbor = roofNamed('roof-neighbor', NEIGHBOR_OFFSET)
const gabled = roofSceneNode(sampleRoof(GABLE_KINDS, { id: 'roof-gabled' }), FLOOR)

const wholeRoof = (roofId: string): SurfaceRef => ({ kind: 'roof-plane', roofId })
const southPlane = (roofId: string): SurfaceRef => ({
  kind: 'roof-plane',
  roofId,
  edgeId: 'south',
})

interface Click {
  readonly roofs: readonly RoofSceneNode[]
  readonly selected?: readonly RoofSceneNode[]
  /** The paint target before the click. */
  readonly active?: SurfaceRef
  /** Where the camera stands and what it looks at, each as a plan point and a height. */
  readonly from: readonly [Point, number]
  readonly to: readonly [Point, number]
}

/** Clicks the canvas center of a camera that looks at the roofs of a scene. */
function click({ roofs, selected = [], active, from, to }: Click) {
  const root = sceneOnce(
    sceneGraph({
      nodes: [{ id: 'floor:f1', kind: 'floor', name: 'Ground', elevation: 0 }],
      elements: { roof: [...roofs] },
    }),
  ).root
  root.updateMatrixWorld(true)
  const selection = createSelectionStore()
  const surfaceSelection = createSurfaceSelectionStore()
  selected.forEach((roof) => selection.toggle(roof.element))
  if (active !== undefined) surfaceSelection.select(active)
  const eye = planToWorld(...from)
  const target = planToWorld(...to)
  const camera = new PerspectiveCamera(50, 1, 1, 100000)
  camera.position.set(eye.x, eye.y, eye.z)
  camera.lookAt(target.x, target.y, target.z)
  camera.updateMatrixWorld(true)

  commitSelectionAt(centerClick(), {
    domElement: stubCanvas(),
    camera,
    raycaster: new Raycaster(),
    pick: pickIn(root),
    selection,
    surfaceSelection,
  })
  return { selection, surfaceSelection }
}

/** Looks straight down at the south slope of the roof at `offset` along plan x. */
function southSlope(offset = 0): Pick<Click, 'from' | 'to'> {
  const spot = { x: SOUTH_SLOPE.x + offset, y: SOUTH_SLOPE.y }
  return { from: [spot, OVERHEAD], to: [spot, 0] }
}

/** Clicks the south slope of the roof at `offset`, with `selected` roofs selected first. */
function clickSouthSlope(selected: readonly RoofSceneNode[], offset = 0, active?: SurfaceRef) {
  const roofs = [first, neighbor]
  return click({ roofs, selected, ...(active && { active }), ...southSlope(offset) })
}

describe('commitSelectionAt on a roof', () => {
  it('targets the whole roof when the click lands on a roof that is not selected', () => {
    const { selection, surfaceSelection } = clickSouthSlope([])

    expect(selection.getSelectedIds()).toEqual(new Set([first.id]))
    expect(surfaceSelection.getActiveSurface()).toStrictEqual(wholeRoof(first.roofId))
  })

  it('targets the plane when the click lands on a plane of the roof that is already selected', () => {
    const { surfaceSelection } = clickSouthSlope([first])

    expect(surfaceSelection.getActiveSurface()).toStrictEqual(southPlane(first.roofId))
  })

  it('targets the other roof whole when the click lands on a plane of an unselected roof', () => {
    const { selection, surfaceSelection } = clickSouthSlope([first], NEIGHBOR_OFFSET)

    expect(selection.getSelectedIds()).toEqual(new Set([neighbor.id]))
    expect(surfaceSelection.getActiveSurface()).toStrictEqual(wholeRoof(neighbor.roofId))
  })

  it('targets a selected roof whole on a click on its plane while another roof is the target', () => {
    const { surfaceSelection } = clickSouthSlope(
      [first, neighbor],
      NEIGHBOR_OFFSET,
      wholeRoof(first.roofId),
    )

    expect(surfaceSelection.getActiveSurface()).toStrictEqual(wholeRoof(neighbor.roofId))
  })
})

const eastGable: SurfaceRef = {
  kind: 'gable-wall',
  roofId: gabled.roofId,
  edgeId: 'east',
  side: 'outside',
}
const gabledTrim: SurfaceRef = { kind: 'roof-trim', roofId: gabled.roofId }

/** Looks level at the east gable wall from outside, above the plate. */
const EAST_GABLE_VIEW: Pick<Click, 'from' | 'to'> = {
  from: [{ x: 20000, y: 3000 }, 3200],
  to: [{ x: 10000, y: 3000 }, 3200],
}

/** Looks level at the middle of the south fascia from in front of it. */
function southFasciaView(): Pick<Click, 'from' | 'to'> {
  const fascia = gabled.fascias.find((candidate) => candidate.edgeId === 'south')
  if (fascia === undefined) throw new Error('the gabled roof has no south fascia')
  const middle = { x: (fascia.from.x + fascia.to.x) / 2, y: fascia.from.y }
  const height = (fascia.bottom + fascia.top) / 2
  return { from: [{ x: middle.x, y: middle.y - OVERHEAD }, height], to: [middle, height] }
}

const PARTS: [string, SurfaceRef, Pick<Click, 'from' | 'to'>][] = [
  ['a gable wall', eastGable, EAST_GABLE_VIEW],
  ['the trim', gabledTrim, southFasciaView()],
]

describe('commitSelectionAt on a gable wall or the trim of a roof', () => {
  it.each(PARTS)('targets %s at the first click on the roof', (_, surface, view) => {
    const { selection, surfaceSelection } = click({ roofs: [gabled], ...view })

    expect(selection.getSelectedIds()).toEqual(new Set([gabled.id]))
    expect(surfaceSelection.getActiveSurface()).toStrictEqual(surface)
  })

  it.each(PARTS)('targets %s of the selected roof over any target', (_, surface, view) => {
    for (const active of [wholeRoof(gabled.roofId), southPlane(gabled.roofId), eastGable]) {
      const scene = { roofs: [gabled], selected: [gabled], active }

      const { surfaceSelection } = click({ ...scene, ...view })

      expect(surfaceSelection.getActiveSurface()).toStrictEqual(surface)
    }
  })
})

describe('commitSelectionAt on a plane of the selected roof', () => {
  const { roofId } = first

  it.each<[string, SurfaceRef]>([
    ['the outside of a gable of the roof', { ...eastGable, roofId }],
    ['the inside of a gable of the roof', { ...eastGable, roofId, side: 'inside' }],
    ['the trim of the roof', { kind: 'roof-trim', roofId }],
    ['a wall face', { kind: 'wall-face', wallId: 'w1', side: 'left' }],
    ['a plane of another roof', southPlane(neighbor.roofId)],
    ['a gable of another roof', eastGable],
  ])('targets the whole roof after %s', (_, active) => {
    const { surfaceSelection } = clickSouthSlope([first], 0, active)

    expect(surfaceSelection.getActiveSurface()).toStrictEqual(wholeRoof(roofId))
  })

  it.each<[string, SurfaceRef]>([
    ['the whole roof', wholeRoof(roofId)],
    ['a plane of the roof', { kind: 'roof-plane', roofId, edgeId: 'north' }],
    ['the deck of the roof', { kind: 'roof-deck', roofId }],
    ['the gutter lining of the roof', { kind: 'roof-gutter', roofId }],
  ])('targets the plane after %s', (_, active) => {
    const { surfaceSelection } = clickSouthSlope([first], 0, active)

    expect(surfaceSelection.getActiveSurface()).toStrictEqual(southPlane(roofId))
  })
})
