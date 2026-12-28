import { describe, expect, it } from 'vitest'
import {
  builtinBrickSizes,
  builtinCladdingPatterns,
  deriveSceneGraph,
  exteriorRegionRef,
  getEntry,
  inBrickSize,
  outdoorFaces,
  surfaceKey,
  treatmentForPattern,
  type CladdingPattern,
  type ChimneySceneNode,
  type FloorPlanGeometry,
  type NamedBrickSize,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../core'
import { everyRoofProject } from '../bridge/react/every-roof-harness-fixtures'
import { HARNESS_FIXTURES } from '../bridge/react/harness-fixtures'
import { resolveHarnessPaint } from './harness-paint'

const SIDES = ['left', 'right'] as const

const STORY_CLADDINGS = [
  ['ground', 'brick-flemish-bond'],
  ['upper', 'clapboard'],
] as const

const STACK_CLADDINGS = [
  ['main-stack', 'brick-common-bond'],
  ['wing-stack', 'brick-english-bond'],
] as const

// The story that holds each wall, the wall, and its cladding.
const WALL_CLADDINGS = [
  ['ground', 'wing-2', 'coursed-stone'],
  ['ground', 'wing-3', 'board-and-batten'],
  ['upper', 'upper-2', 'stucco'],
  ['upper', 'upper-0', 'shingle-siding'],
] as const

const project = everyRoofProject()
const planGeometry = deriveSceneGraph(project).planGeometry ?? []

const cladBuildingStore = (): Record<string, SurfaceTreatment> =>
  resolveHarnessPaint('clad-building') ?? {}

function cladding(id: string): CladdingPattern {
  const entry = getEntry(builtinCladdingPatterns, id)
  if (entry === undefined) throw new Error(`no built-in cladding "${id}"`)
  return entry
}

const storyKey = (floorId: string): string => surfaceKey({ kind: 'story-exterior', floorId })

const stackKey = (chimneyId: string): string => surfaceKey({ kind: 'chimney', chimneyId })

const wallSideKey = (wallId: string, side: 'left' | 'right'): string =>
  surfaceKey(exteriorRegionRef(wallId, side))

function outdoorSides(
  floorId: string,
  wallId: string,
  stories: readonly FloorPlanGeometry[] = planGeometry,
): ('left' | 'right')[] {
  const geometry = stories.find((candidate) => candidate.floorId === floorId)
  if (geometry === undefined) throw new Error(`no plan geometry for the story "${floorId}"`)
  const faces = outdoorFaces(geometry).filter((face) => face.wallId === wallId)
  return SIDES.filter((side) => faces.some((face) => face.side === side))
}

describe('the paint store of the clad test building', () => {
  it('clads the ground story in Flemish bond and the upper story in clapboard', () => {
    const store = cladBuildingStore()

    for (const [floorId, id] of STORY_CLADDINGS) {
      expect(store[storyKey(floorId)], floorId).toEqual(treatmentForPattern(cladding(id)))
    }
  })

  it('lays the main stack in common bond and the wing stack in English bond', () => {
    const store = cladBuildingStore()

    for (const [chimneyId, id] of STACK_CLADDINGS) {
      expect(store[stackKey(chimneyId)], chimneyId).toEqual(treatmentForPattern(cladding(id)))
    }
  })

  it.each(WALL_CLADDINGS)(
    'gives the outdoor sides of the %s wall %s a cladding of their own, %s',
    (floorId, wallId, id) => {
      const store = cladBuildingStore()
      const outdoors = outdoorSides(floorId, wallId)

      expect(outdoors).not.toHaveLength(0)
      for (const side of SIDES) {
        const expected = outdoors.includes(side) ? treatmentForPattern(cladding(id)) : undefined
        expect(store[wallSideKey(wallId, side)], side).toEqual(expected)
      }
    },
  )

  it('leaves the wing front and the far east wall of the wing in the brick of their story', () => {
    const store = cladBuildingStore()

    expect(store[storyKey('ground')]).toEqual(treatmentForPattern(cladding('brick-flemish-bond')))
    for (const wallId of ['wing-0', 'wing-1']) {
      for (const side of SIDES) {
        expect(store[wallSideKey(wallId, side)], `${wallId} ${side}`).toBeUndefined()
        expect(store[surfaceKey({ kind: 'wall-face', wallId, side })]).toBeUndefined()
      }
    }
  })

  it('holds no other key, and names only stories, walls, and stacks of the building', () => {
    const floorIds = project.floors.map((floor) => floor.id)
    const wallIds = project.floors.flatMap((floor) => floor.walls.map((wall) => wall.id))
    const stackIds = (project.chimneys ?? []).map((chimney) => chimney.id)

    for (const [floorId] of STORY_CLADDINGS) expect(floorIds).toContain(floorId)
    for (const [chimneyId] of STACK_CLADDINGS) expect(stackIds).toContain(chimneyId)
    for (const [, wallId] of WALL_CLADDINGS) expect(wallIds).toContain(wallId)
    const wallKeys = WALL_CLADDINGS.flatMap(([floorId, wallId]) =>
      outdoorSides(floorId, wallId).map((side) => wallSideKey(wallId, side)),
    )
    const keys = [
      ...STORY_CLADDINGS.map(([floorId]) => storyKey(floorId)),
      ...STACK_CLADDINGS.map(([chimneyId]) => stackKey(chimneyId)),
      ...wallKeys,
    ]
    expect(Object.keys(cladBuildingStore()).sort()).toEqual(keys.sort())
  })

  it('shows every motif kind that a cladding has', () => {
    const kinds = Object.values(cladBuildingStore()).map((treatment) =>
      treatment.kind === 'pattern' ? cladding(treatment.patternId).motif.kind : treatment.kind,
    )

    expect([...new Set(kinds)].sort()).toEqual(['battens', 'bond', 'courses', 'laps', 'plain'])
  })
})

const CLADDING_IDS = Object.keys(builtinCladdingPatterns.entries)

const BRICK_SIZE_IDS = Object.keys(builtinBrickSizes.entries)

const roomStoryKey = storyKey('demo')

function brickSize(id: string): NamedBrickSize {
  const entry = getEntry(builtinBrickSizes, id)
  if (entry === undefined) throw new Error(`no built-in brick size "${id}"`)
  return entry
}

describe('the paint stores that clad the harness room', () => {
  it.each(CLADDING_IDS)('clads the story of the room in %s', (id) => {
    expect(resolveHarnessPaint(`cladding:${id}`)).toEqual({
      [roomStoryKey]: treatmentForPattern(cladding(id)),
    })
  })

  it.each(['cladding:', 'cladding:unknown', 'cladding:slate', 'cladding:plank'])(
    'gives no paint for %s, which names no cladding',
    (param) => {
      expect(resolveHarnessPaint(param)).toBeUndefined()
    },
  )

  it.each(BRICK_SIZE_IDS)('lays the story of the room in Flemish bond at the %s size', (id) => {
    const flemish = treatmentForPattern(cladding('brick-flemish-bond'))
    if (flemish.kind !== 'pattern') throw new Error('Flemish bond is no pattern')

    expect(resolveHarnessPaint(`brick-size:${id}`)).toEqual({
      [roomStoryKey]: inBrickSize(flemish, brickSize(id)),
    })
  })

  it.each(['brick-size:', 'brick-size:unknown'])(
    'gives no paint for %s, which names no brick size',
    (param) => {
      expect(resolveHarnessPaint(param)).toBeUndefined()
    },
  )

  it('adds clapboard to the outdoor face of the east wall beside the brick of the story', () => {
    const roomStories = HARNESS_FIXTURES['image-textures'].planGeometry ?? []

    expect(outdoorSides('demo', 'east', roomStories)).toContain('right')
    expect(resolveHarnessPaint('brick-and-siding')).toEqual({
      [roomStoryKey]: treatmentForPattern(cladding('brick-flemish-bond')),
      [wallSideKey('east', 'right')]: treatmentForPattern(cladding('clapboard')),
    })
  })
})

describe('the paint store of the harness stack', () => {
  it('lays the stack of the chimney scenes in common bond', () => {
    const surface: SurfaceRef = { kind: 'chimney', chimneyId: 'stack' }
    const chimneys = (HARNESS_FIXTURES['chimney-roof'].elements.chimney ?? []) as ChimneySceneNode[]

    expect(chimneys.map((node) => node.surface)).toContainEqual(surface)
    expect(resolveHarnessPaint('brick-stack')).toEqual({
      [surfaceKey(surface)]: treatmentForPattern(cladding('brick-common-bond')),
    })
  })
})
