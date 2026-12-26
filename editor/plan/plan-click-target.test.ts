import { describe, expect, it } from 'vitest'

import {
  BUILTIN_ELEMENT_KINDS,
  createFloor,
  linePath,
  roofSceneNode,
  porchSceneNode,
  type ChimneySceneNode,
  type DimensionSceneNode,
  type ElementRef,
  type FurnitureSceneNode,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
  type StairSceneNode,
  type UnderlaySceneNode,
  type WallSceneNode,
} from '../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

import { scopeSceneToLayer } from './edit-layer-scope'
import { DEFAULT_HIT_TOLERANCE_MM } from './hit-test'
import { planClickTarget } from './plan-click-target'
import type { PlanSelectables } from './plan-hit-test'

const WALL_THICKNESS_MM = 114
const HALF_SIDE_MM = 100

function selectablesOf(graph: SceneGraph, hiddenNodeIds?: ReadonlySet<string>): PlanSelectables {
  return {
    graph,
    kinds: BUILTIN_ELEMENT_KINDS,
    hiddenNodeIds: hiddenNodeIds ?? new Set<string>(),
  }
}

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

function room(
  id: string,
  polygon: { x: number; y: number }[],
  holes?: { x: number; y: number }[][],
): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id,
    kind: 'room',
    floorId: 'g',
    polygon,
    area: 0,
    clearPolygon: polygon,
    ...(holes === undefined ? {} : { holes }),
  })
}

function square(center: Point, halfSide: number): { x: number; y: number }[] {
  return [
    { x: center.x - halfSide, y: center.y - halfSide },
    { x: center.x + halfSide, y: center.y - halfSide },
    { x: center.x + halfSide, y: center.y + halfSide },
    { x: center.x - halfSide, y: center.y + halfSide },
  ]
}

function dimension(
  id: string,
  start: { x: number; y: number },
  end: { x: number; y: number },
): DimensionSceneNode {
  return sceneNode<DimensionSceneNode>({
    id,
    kind: 'dimension',
    floorId: 'g',
    start,
    end,
    offset: 0,
    length: 0,
  })
}

function furnitureAt(center: Point): FurnitureSceneNode {
  return sceneNode<FurnitureSceneNode>({
    id: 'furniture:f1',
    kind: 'furniture',
    floorId: 'g',
    footprintCorners: square(center, HALF_SIDE_MM) as FurnitureSceneNode['footprintCorners'],
    elevationZ: 0,
    height: 700,
    assetRef: { scope: 'user', contentHash: 'h' },
  })
}

function stairAt(center: Point): StairSceneNode {
  return sceneNode<StairSceneNode>({
    id: 'stair:s1',
    kind: 'stair',
    floorId: 'g',
    wellFloorId: 'upper',
    runType: 'straight',
    position: { x: center.x - HALF_SIDE_MM, y: center.y - HALF_SIDE_MM },
    width: 2 * HALF_SIDE_MM,
    length: 2 * HALF_SIDE_MM,
    rotation: 0,
  })
}

function stackOn(floorId: string, center: Point): ChimneySceneNode {
  return {
    id: `chimney:stack:${floorId}`,
    kind: 'chimney',
    element: { kind: 'chimney', id: 'stack' },
    chimneyId: 'stack',
    floorId,
    corners: square(center, HALF_SIDE_MM) as ChimneySceneNode['corners'],
    bottom: 0,
    top: 6000,
    surface: { kind: 'chimney', chimneyId: 'stack' },
    roofOver: false,
  }
}

// Footprint spans x in [0, 2000] and y in [0, 2000] (offset is the top-left).
const underlayNode: UnderlaySceneNode = sceneNode<UnderlaySceneNode>({
  id: 'underlay:u1',
  kind: 'underlay',
  floorId: 'g',
  source: { kind: 'raster', image: { scope: 'project', contentHash: 'abc' } },
  width: 200,
  height: 200,
  placement: { offset: { x: 0, y: 2000 }, millimetersPerPixel: 10, rotation: 0 },
  opacity: 1,
  visible: true,
})

const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })
/** A 10 m by 6 m hip roof whose eave rectangle runs from -400 to 10400 and from -400 to 6400. */
const hipRoof = roofSceneNode(sampleRoof(HIP_KINDS), floor)
const SOUTH_EAVE_MIDPOINT: Point = { x: 5000, y: -400 }
const SOUTH_PLANE_MIDDLE: Point = { x: 5000, y: 1000 }

/** A 6 m by 2.4 m deck from (0, 0), with the house to the north of y = 2400. */
const porch = porchSceneNode(samplePorch(), {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
})
const DECK_MIDDLE: Point = { x: 3000, y: 1200 }
const WALL_BESIDE_THE_DECK: Point = { x: 3000, y: 2430 }

const NO_WALLS = sceneGraph({ underlays: [underlayNode] })

function targetAt(selectables: PlanSelectables, world: Point): ElementRef | null {
  return planClickTarget(selectables, world, DEFAULT_HIT_TOLERANCE_MM)
}

describe('planClickTarget', () => {
  it('selects a furniture piece over a wall', () => {
    const graph = sceneGraph({
      walls: [wall('wall:a', { x: 0, y: 1000 }, { x: 2000, y: 1000 })],
      furniture: [furnitureAt({ x: 1000, y: 1000 })],
    })

    expect(targetAt(selectablesOf(graph), { x: 1000, y: 1000 })).toEqual({
      kind: 'furniture',
      id: 'f1',
    })
  })

  it('selects a stair', () => {
    const graph = sceneGraph({ stairs: [stairAt({ x: 1000, y: 1000 })] })

    expect(targetAt(selectablesOf(graph), { x: 1000, y: 1000 })).toEqual({
      kind: 'stair',
      id: 's1',
    })
  })

  it('selects the wall when the point lies on a wall over an underlay', () => {
    const graph = sceneGraph({
      walls: [wall('wall:a', { x: 0, y: 1000 }, { x: 1000, y: 1000 })],
      underlays: [underlayNode],
    })

    expect(targetAt(selectablesOf(graph), { x: 500, y: 1000 })).toEqual({
      kind: 'wall',
      id: 'a',
    })
  })

  it('selects the underlay when the point is over only an underlay', () => {
    expect(targetAt(selectablesOf(NO_WALLS), { x: 1500, y: 1000 })).toEqual(underlayNode.element)
  })

  it('selects nothing when the point is over nothing', () => {
    expect(targetAt(selectablesOf(NO_WALLS), { x: 9000, y: 9000 })).toBeNull()
  })

  it('selects the room beneath a hidden dimension', () => {
    const graph = sceneGraph({
      rooms: [room('room:a', square({ x: 2000, y: 2000 }, 2000))],
      dimensions: [dimension('dimension:d1', { x: 0, y: 2000 }, { x: 4000, y: 2000 })],
    })

    expect(targetAt(selectablesOf(graph, new Set(['dimension:d1'])), { x: 2000, y: 2000 })).toEqual(
      { kind: 'room', id: 'a' },
    )
  })

  it('selects the inner room when a room sits inside another', () => {
    const inner = square({ x: 2000, y: 2000 }, 500)
    const graph = sceneGraph({
      rooms: [
        room('room:outer', square({ x: 2000, y: 2000 }, 2000), [inner]),
        room('room:inner', inner),
      ],
    })

    expect(targetAt(selectablesOf(graph), { x: 2000, y: 2000 })).toEqual({
      kind: 'room',
      id: 'inner',
    })
  })

  it.each(['f1', 'f2'])('selects the stack on its plan of floor %s', (floorId) => {
    const center = { x: 1000, y: 1000 }
    const graph = sceneGraph({ elements: { chimney: [stackOn(floorId, center)] } })

    expect(targetAt(selectablesOf(graph), center)).toEqual({
      kind: 'chimney',
      id: 'stack',
    } satisfies ElementRef)
  })

  it('selects a roof on its eave', () => {
    const graph = sceneGraph({ elements: { roof: [hipRoof] } })

    expect(targetAt(selectablesOf(graph), SOUTH_EAVE_MIDPOINT)).toEqual(hipRoof.element)
  })

  it('selects the room under a roof in the middle of a roof plane', () => {
    const graph = sceneGraph({
      rooms: [
        room('room:a', [
          { x: 0, y: 0 },
          { x: 10000, y: 0 },
          { x: 10000, y: 6000 },
          { x: 0, y: 6000 },
        ]),
      ],
      elements: { roof: [hipRoof] },
    })

    expect(targetAt(selectablesOf(graph), SOUTH_PLANE_MIDDLE)).toEqual({
      kind: 'room',
      id: 'a',
    })
  })

  it('selects a porch on its deck', () => {
    const graph = sceneGraph({ elements: { porch: [porch] } })

    expect(targetAt(selectablesOf(graph), DECK_MIDDLE)).toEqual(porch.element)
  })

  it('selects the house wall beside a porch deck rather than the porch', () => {
    const graph = sceneGraph({
      walls: [wall('wall:house', { x: 0, y: 2400 }, { x: 6000, y: 2400 })],
      elements: { porch: [porch] },
    })

    expect(targetAt(selectablesOf(graph), WALL_BESIDE_THE_DECK)).toEqual({
      kind: 'wall',
      id: 'house',
    })
  })
})

describe('planClickTarget on the walls edit layer', () => {
  const click = { x: 1000, y: 1000 }

  it('does not hit a furniture piece', () => {
    const graph = scopeSceneToLayer(sceneGraph({ furniture: [furnitureAt(click)] }), 'walls')

    expect(targetAt(selectablesOf(graph), click)).toBeNull()
  })

  it.each([
    ['a stack', { elements: { chimney: [stackOn('f1', click)] } }, click],
    ['a roof', { elements: { roof: [hipRoof] } }, SOUTH_EAVE_MIDPOINT],
    ['a porch', { elements: { porch: [porch] } }, DECK_MIDDLE],
    ['a stair', { stairs: [stairAt(click)] }, click],
  ])('hits %s under a furniture piece', (_name, parts, point) => {
    const graph = scopeSceneToLayer(
      sceneGraph({ ...parts, furniture: [furnitureAt(point)] }),
      'walls',
    )

    expect(targetAt(selectablesOf(graph), point)).not.toBeNull()
    expect(targetAt(selectablesOf(graph), point)?.kind).not.toBe('furniture')
  })
})
