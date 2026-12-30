import { describe, expect, it } from 'vitest'
import {
  ROOF_NODE_PREFIX,
  colorFromHex,
  deriveSceneGraph,
  exteriorRegionRef,
  pointInPolygon,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  type Project,
  type SceneGraph,
  type SurfaceRef,
} from '../../core'
import {
  HOUSE_FLOOR_ID,
  UPPER_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  houseWithUpperFloor,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { GABLE_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { isSurfaceOfSelection, paintTargetForSelection } from './entity-surface'

const PARTITION = houseWall('partition', { x: 6000, y: 0 }, { x: 6000, y: 6000 })
const GARDEN = houseWall('garden', { x: 0, y: 9000 }, { x: 4000, y: 9000 })
const INNER_BAY = southBay({ id: 'bay-in', hostWallId: 'partition', position: 3000 })

const graph = deriveSceneGraph(
  houseProject(
    houseFloor([southBay(), INNER_BAY], {
      walls: [...houseWalls(), PARTITION, GARDEN],
      roofs: [sampleRoof(GABLE_KINDS)],
    }),
  ),
)
const upperGraph = deriveSceneGraph(houseWithUpperFloor())

const story = (floorId: string): SurfaceRef => ({ kind: 'story-exterior', floorId })
const STORY = story(HOUSE_FLOOR_ID)
const UPPER_STORY = story(UPPER_FLOOR_ID)
const GABLE_END: SurfaceRef = {
  kind: 'gable-wall',
  roofId: 'roof-sample',
  edgeId: 'east',
  side: 'outside',
}

const whole = (wallId: string, side: 'left' | 'right'): SurfaceRef => ({
  kind: 'wall-face',
  wallId,
  side,
})
const facetFace = (index: number): SurfaceRef =>
  exteriorRegionRef(`bay:bay-1:facet:${index}`, 'right')

const WEST_ROOM = graph.rooms.find((room) =>
  pointInPolygon({ x: 3000, y: 3000 }, room.clearPolygon),
)!
const BRICK_RED = solidTreatment(colorFromHex('#8a3b2b'), 'matte')

function paintOn(...surfaces: SurfaceRef[]): Project['paint'] {
  return Object.fromEntries(surfaces.map((surface) => [surfaceKey(surface), BRICK_RED]))
}

interface Choice {
  readonly active?: SurfaceRef | null
  readonly on?: SceneGraph
  readonly paint?: Project['paint']
  readonly selectedBefore?: string | undefined
}

function targetOf(entityId: string, { active = null, on = graph, ...rest }: Choice) {
  return paintTargetForSelection(new Set([entityId]), active, {
    graph: on,
    paint: undefined,
    ...rest,
  })
}

const select = (surface: SurfaceRef) => ({ kind: 'select', surface })

const ANOTHER = 'wall:east'

interface Subject {
  readonly what: string
  readonly entityId: string
  /** The outdoor face of the plan rows, for the facet that a cladding points to. */
  readonly faceOf: (facetIndex: number) => SurfaceRef
  readonly indoorId: string
  readonly indoorTarget: SurfaceRef
}

const SUBJECTS: Subject[] = [
  {
    what: 'wall',
    entityId: 'wall:south',
    faceOf: () => exteriorRegionRef('south', 'right'),
    indoorId: 'wall:partition',
    indoorTarget: roomSurfaceRef('room-walls', WEST_ROOM),
  },
  {
    what: 'bay',
    entityId: 'bay:bay-1',
    faceOf: facetFace,
    indoorId: 'bay:bay-in',
    indoorTarget: whole('bay:bay-in:facet:0', 'left'),
  },
]

const CLAD = [
  { by: 'the story entry', paint: paintOn(STORY), facetIndex: 0 },
  { by: 'another wall', paint: paintOn(exteriorRegionRef('north', 'right')), facetIndex: 0 },
  { by: 'one facet of a bay', paint: paintOn(facetFace(2)), facetIndex: 2 },
  { by: 'a gable', paint: paintOn(GABLE_END), facetIndex: 0 },
]

describe.each(SUBJECTS)(
  'the paint target of a selected $what on a story with no cladding',
  ({ entityId, faceOf }) => {
    it.each<[string, string | undefined, SurfaceRef | null]>([
      ['no surface is active after another entity', ANOTHER, null],
      ['no surface is active after no entity', undefined, null],
      ['another story is active after another entity', ANOTHER, UPPER_STORY],
      ['another story is active after no entity', undefined, UPPER_STORY],
    ])('is its story when %s', (_, selectedBefore, active) => {
      expect(targetOf(entityId, { active, selectedBefore })).toEqual(select(STORY))
    })

    it('is its story when the only entries are a whole side and a cladding left indoors', () => {
      const paint = paintOn(whole('south', 'right'), exteriorRegionRef('partition', 'right'))

      expect(targetOf(entityId, { paint, selectedBefore: ANOTHER })).toEqual(select(STORY))
    })

    it.each([ANOTHER, undefined, entityId])(
      'stays on its story, when %s was selected before',
      (selectedBefore) => {
        expect(targetOf(entityId, { active: STORY, selectedBefore })).toEqual({ kind: 'keep' })
      },
    )

    it.each([ANOTHER, undefined, entityId])(
      'stays on its outdoor face, when %s was selected before',
      (selectedBefore) => {
        const change = targetOf(entityId, { active: faceOf(0), selectedBefore })

        expect(change).toEqual({ kind: 'keep' })
      },
    )
  },
)

describe.each(SUBJECTS)(
  'the paint target of a selected $what on a clad story',
  ({ entityId, faceOf }) => {
    it.each(CLAD)(
      'clad by $by, is its outdoor face when the active story was left by another selection',
      ({ paint, facetIndex }) => {
        for (const selectedBefore of [ANOTHER, undefined]) {
          const change = targetOf(entityId, { active: STORY, paint, selectedBefore })

          expect(change).toEqual(select(faceOf(facetIndex)))
        }
      },
    )

    it.each(CLAD)('clad by $by, stays on its story while it stays selected', ({ paint }) => {
      const change = targetOf(entityId, { active: STORY, paint, selectedBefore: entityId })

      expect(change).toEqual({ kind: 'keep' })
    })
  },
)

describe.each(SUBJECTS)(
  'the paint target of a selected $what with no outdoor face',
  ({ indoorId, indoorTarget }) => {
    it.each([
      ['bare', undefined],
      ['clad', paintOn(STORY)],
    ])('starts indoors though its %s story is active', (_, paint) => {
      for (const selectedBefore of [ANOTHER, indoorId]) {
        const change = targetOf(indoorId, { active: STORY, paint, selectedBefore })

        expect(change).toEqual(select(indoorTarget))
      }
    })
  },
)

describe('the paint target of a selected wall on a bare story above a clad one', () => {
  it('is the upper story', () => {
    const change = targetOf('wall:upper-south', {
      on: upperGraph,
      paint: paintOn(STORY),
      selectedBefore: 'wall:south',
    })

    expect(change).toEqual(select(UPPER_STORY))
  })
})

interface Ownership {
  readonly what: string
  readonly selected: string[]
  readonly surface?: SurfaceRef
  readonly on?: SceneGraph
}

const isOwned = ({ selected, surface = STORY, on = graph }: Ownership) =>
  isSurfaceOfSelection(surface, new Set(selected), on)

const ON_THE_UPPER_STORY = { surface: UPPER_STORY, on: upperGraph }

describe('whether the story is a surface of the selection', () => {
  it.each<Ownership>([
    { what: 'a wall with an outdoor face', selected: ['wall:south'] },
    { what: 'a bay with an outdoor face', selected: ['bay:bay-1'] },
    { what: 'a wall of the upper story', selected: ['wall:upper-south'], ...ON_THE_UPPER_STORY },
  ])('is so for $what', (ownership) => {
    expect(isOwned(ownership)).toBe(true)
  })

  it.each<Ownership>([
    { what: 'a partition', selected: ['wall:partition'] },
    { what: 'a bay indoors', selected: ['bay:bay-in'] },
    { what: 'a wall of another story', selected: ['wall:south'], ...ON_THE_UPPER_STORY },
    { what: 'a room', selected: graph.rooms.slice(0, 1).map((room) => room.id) },
    { what: 'a roof', selected: [`${ROOF_NODE_PREFIX}roof-sample`] },
    { what: 'two walls', selected: ['wall:south', 'wall:east'] },
    { what: 'nothing', selected: [] },
  ])('is not so for $what', (ownership) => {
    expect(isOwned(ownership)).toBe(false)
  })
})
