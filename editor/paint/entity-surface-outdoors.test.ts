import { describe, expect, it } from 'vitest'
import {
  CHIMNEY_NODE_PREFIX,
  ROOF_NODE_PREFIX,
  colorFromHex,
  deriveSceneGraph,
  exteriorRegionRef,
  solidTreatment,
  surfaceKey,
  type Bay,
  type Project,
  type SceneGraph,
  type SurfaceRef,
} from '../../core'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { paintTargetForSelection } from './entity-surface'

type Side = 'left' | 'right'

// The house runs counterclockwise, so the right side of each of its walls is outdoors.
const PARTITION = houseWall('partition', { x: 6000, y: 0 }, { x: 6000, y: 6000 })
const GARDEN = houseWall('garden', { x: 0, y: 9000 }, { x: 4000, y: 9000 })

function storyGraph(bays: readonly Bay[] = []): SceneGraph {
  const walls = [...houseWalls(), PARTITION, GARDEN]
  return deriveSceneGraph(houseProject(houseFloor(bays, { walls })))
}

const story = storyGraph()
const bayStory = storyGraph([southBay()])
const indoorBayStory = storyGraph([southBay({ hostWallId: 'partition', position: 3000 })])
const storyWithNoGeometry = sceneGraph({ nodes: story.nodes, walls: story.walls })

const whole = (wallId: string, side: Side): SurfaceRef => ({ kind: 'wall-face', wallId, side })
const facet = (index: number): string => `bay:bay-1:facet:${index}`

const BRICK_RED = solidTreatment(colorFromHex('#8a3b2b'), 'matte')

function paintOn(...surfaces: SurfaceRef[]): Project['paint'] {
  return Object.fromEntries(surfaces.map((surface) => [surfaceKey(surface), BRICK_RED]))
}

interface Choice {
  readonly active?: SurfaceRef | null
  readonly graph?: SceneGraph
  readonly paint?: Project['paint']
}

function targetOf(entityId: string, { active = null, graph = story, paint }: Choice = {}) {
  return paintTargetForSelection(new Set([entityId]), active, { graph, paint })
}

const select = (surface: SurfaceRef) => ({ kind: 'select', surface })

describe('the paint target of a selected wall with an outdoor face', () => {
  it.each([
    ['no surface', null],
    ['a face of another wall', exteriorRegionRef('east', 'right')],
  ])('is its outdoor face when the active surface is %s', (_, active) => {
    expect(targetOf('wall:south', { active })).toEqual(select(exteriorRegionRef('south', 'right')))
  })

  it.each([
    ['its outdoor face', exteriorRegionRef('south', 'right')],
    ['its whole right side', whole('south', 'right')],
    ['its whole left side', whole('south', 'left')],
  ])('stays as it is when %s is the active surface', (_, active) => {
    expect(targetOf('wall:south', { active })).toEqual({ kind: 'keep' })
  })

  it.each<[string, Side, SurfaceRef[]]>([
    ['nothing is painted', 'left', []],
    ['its right side has its own cladding', 'right', [exteriorRegionRef('garden', 'right')]],
    ['its right side holds only a whole-side entry', 'left', [whole('garden', 'right')]],
    [
      'both sides have their own cladding',
      'left',
      [exteriorRegionRef('garden', 'right'), exteriorRegionRef('garden', 'left')],
    ],
  ])('for a wall with two outdoor sides, when %s, is the %s one', (_, side, painted) => {
    const paint = paintOn(...painted)

    expect(targetOf('wall:garden', { paint })).toEqual(select(exteriorRegionRef('garden', side)))
  })
})

describe('the paint target of a selected wall with no outdoor face', () => {
  it.each([
    ['nothing is painted', []],
    ['an own cladding is left on it', [exteriorRegionRef('partition', 'right')]],
  ])('is the whole left side of a partition when %s', (_, painted) => {
    const paint = paintOn(...painted)

    expect(targetOf('wall:partition', { paint })).toEqual(select(whole('partition', 'left')))
  })

  it('is the whole left side when the graph has no plan geometry', () => {
    const target = targetOf('wall:south', { graph: storyWithNoGeometry })

    expect(target).toEqual(select(whole('south', 'left')))
  })

  it('is the whole left side of a wall that the graph does not hold', () => {
    expect(targetOf('wall:gone')).toEqual(select(whole('gone', 'left')))
  })
})

describe('the paint target of a selected bay on a story with outdoor faces', () => {
  it.each<[string, number, SurfaceRef[]]>([
    ['nothing is painted', 0, []],
    ['facet 2 has its own cladding', 2, [exteriorRegionRef(facet(2), 'right')]],
  ])('when %s, is the outdoor face of facet %i', (_, index, painted) => {
    const target = targetOf('bay:bay-1', { graph: bayStory, paint: paintOn(...painted) })

    expect(target).toEqual(select(exteriorRegionRef(facet(index), 'right')))
  })

  it('stays on the outdoor face of a later facet that is the active surface', () => {
    const active = exteriorRegionRef(facet(1), 'right')

    expect(targetOf('bay:bay-1', { graph: bayStory, active })).toEqual({ kind: 'keep' })
  })

  it('is the whole left side of its first facet when no facet has an outdoor face', () => {
    const paint = paintOn(exteriorRegionRef(facet(2), 'right'))

    const target = targetOf('bay:bay-1', { graph: indoorBayStory, paint })

    expect(target).toEqual(select(whole(facet(0), 'left')))
  })
})

describe.each([
  ['nothing', []],
  ['two walls', ['wall:south', 'wall:east']],
  ['a stack and a wall', [`${CHIMNEY_NODE_PREFIX}c1`, 'wall:south']],
  ['a roof and a wall', [`${ROOF_NODE_PREFIX}r1`, 'wall:south']],
])('the paint target when the selection is %s', (_, selected) => {
  it.each<[string, SurfaceRef]>([
    ['an outdoor face', exteriorRegionRef('south', 'right')],
    ['a whole side', whole('south', 'left')],
    ['a ceiling', { kind: 'ceiling', floorId: 'ground' }],
    ['a roof plane', { kind: 'roof-plane', roofId: 'r1', edgeId: 'e2' }],
  ])('is cleared though %s was the active surface', (_what, active) => {
    const change = paintTargetForSelection(new Set(selected), active, {
      graph: story,
      paint: undefined,
    })

    expect(change).toEqual({ kind: 'clear' })
  })
})
