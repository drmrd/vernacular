import { describe, expect, it } from 'vitest'
import {
  CHIMNEY_NODE_PREFIX,
  ROOF_NODE_PREFIX,
  colorFromHex,
  deriveSceneGraph,
  exteriorRegionRef,
  pointInPolygon,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  type Bay,
  type Project,
  type SceneGraph,
  type SurfaceRef,
  type Wall,
} from '../../core'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  houseWithUpperFloor,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { paintTargetForSelection } from './entity-surface'

type Side = 'left' | 'right'

// The house runs counterclockwise, so the right side of each of its walls is outdoors.
const PARTITION = houseWall('partition', { x: 6000, y: 0 }, { x: 6000, y: 6000 })
const GARDEN = houseWall('garden', { x: 0, y: 9000 }, { x: 4000, y: 9000 })

function storyGraph(bays: readonly Bay[] = [], added: readonly Wall[] = []): SceneGraph {
  const walls = [...houseWalls(), PARTITION, GARDEN, ...added]
  return deriveSceneGraph(houseProject(houseFloor(bays, { walls })))
}

const story = storyGraph()
const bayStory = storyGraph([southBay()])
const indoorBayStory = storyGraph([southBay({ hostWallId: 'partition', position: 3000 })])
const storyWithNoGeometry = sceneGraph({ nodes: story.nodes, walls: story.walls })
const upperStory = deriveSceneGraph(houseWithUpperFloor())
// These walls close a room against facet 0 of the bay, so only the later facets stay outdoors.
const bayStoryWithLeanTo = storyGraph(
  [southBay()],
  [
    houseWall('lean-west', { x: 0, y: 0 }, { x: 0, y: -600 }),
    houseWall('lean-south', { x: 0, y: -600 }, { x: 3400, y: -600 }),
  ],
)
// The id of the first bay starts with the whole id of the second one.
const twoBayStory = storyGraph([
  southBay({ id: 'bay-10', position: 1600, width: 1500 }),
  southBay({ position: 5500 }),
])

const WEST_ROOM = story.rooms.find((room) =>
  pointInPolygon({ x: 3000, y: 3000 }, room.clearPolygon),
)!
const WEST_WALLS = roomSurfaceRef('room-walls', WEST_ROOM)

const whole = (wallId: string, side: Side): SurfaceRef => ({ kind: 'wall-face', wallId, side })
const facet = (index: number): string => `bay:bay-1:facet:${index}`

const BRICK_RED = solidTreatment(colorFromHex('#8a3b2b'), 'matte')
// A story with its own entry counts as clad, so a selection targets a face and not the story.
const STORY: SurfaceRef = { kind: 'story-exterior', floorId: 'ground' }
const UPPER_STORY: SurfaceRef = { kind: 'story-exterior', floorId: 'upper' }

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
    const target = targetOf('wall:south', { active, paint: paintOn(STORY) })

    expect(target).toEqual(select(exteriorRegionRef('south', 'right')))
  })

  it.each([
    ['its outdoor face', exteriorRegionRef('south', 'right')],
    ['its whole right side', whole('south', 'right')],
    ['its whole left side', whole('south', 'left')],
  ])('stays as it is when %s is the active surface', (_, active) => {
    expect(targetOf('wall:south', { active })).toEqual({ kind: 'keep' })
  })

  it.each<[string, Side, SurfaceRef[]]>([
    ['no wall of it is painted', 'left', []],
    ['its right side has its own cladding', 'right', [exteriorRegionRef('garden', 'right')]],
    ['its right side holds only a whole-side entry', 'left', [whole('garden', 'right')]],
    [
      'both sides have their own cladding',
      'left',
      [exteriorRegionRef('garden', 'right'), exteriorRegionRef('garden', 'left')],
    ],
  ])('for a wall with two outdoor sides, when %s, is the %s one', (_, side, painted) => {
    const paint = paintOn(STORY, ...painted)

    expect(targetOf('wall:garden', { paint })).toEqual(select(exteriorRegionRef('garden', side)))
  })
})

describe('the paint target of a selected wall on an upper story', () => {
  it('is its outdoor face on that story', () => {
    const paint = paintOn(UPPER_STORY)

    const target = targetOf('wall:upper-south', { graph: upperStory, paint })

    expect(target).toEqual(select(exteriorRegionRef('upper-south', 'right')))
  })
})

describe('the paint target of a selected wall with no outdoor face', () => {
  it.each([
    ['nothing is painted', []],
    ['an own cladding is left on it', [exteriorRegionRef('partition', 'right')]],
  ])('is the walls of the room on the left of a partition when %s', (_, painted) => {
    const paint = paintOn(...painted)

    expect(targetOf('wall:partition', { paint })).toEqual(select(WEST_WALLS))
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
    ['no facet is painted', 0, []],
    ['facet 2 has its own cladding', 2, [exteriorRegionRef(facet(2), 'right')]],
  ])('when %s, is the outdoor face of facet %i', (_, index, painted) => {
    const paint = paintOn(STORY, ...painted)

    const target = targetOf('bay:bay-1', { graph: bayStory, paint })

    expect(target).toEqual(select(exteriorRegionRef(facet(index), 'right')))
  })

  it('is the outdoor face of a later facet when facet 0 is indoors', () => {
    const target = targetOf('bay:bay-1', { graph: bayStoryWithLeanTo, paint: paintOn(STORY) })

    expect(target).toEqual(select(exteriorRegionRef(facet(1), 'right')))
  })

  it('is not taken from a facet of another bay whose id starts the same', () => {
    const paint = paintOn(STORY, exteriorRegionRef('bay:bay-10:facet:1', 'right'))

    const target = targetOf('bay:bay-1', { graph: twoBayStory, paint })

    expect(target).toEqual(select(exteriorRegionRef(facet(0), 'right')))
    expect(targetOf('bay:bay-10', { graph: twoBayStory, paint })).toEqual(
      select(exteriorRegionRef('bay:bay-10:facet:1', 'right')),
    )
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
