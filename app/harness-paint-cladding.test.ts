import { describe, expect, it } from 'vitest'
import {
  builtinCladdingPatterns,
  deriveSceneGraph,
  exteriorRegionRef,
  getEntry,
  outdoorFaces,
  surfaceKey,
  treatmentForPattern,
  type CladdingPattern,
  type SurfaceTreatment,
} from '../core'
import { everyRoofProject } from '../bridge/react/every-roof-harness-fixtures'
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

function outdoorSides(floorId: string, wallId: string): ('left' | 'right')[] {
  const geometry = planGeometry.find((candidate) => candidate.floorId === floorId)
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
