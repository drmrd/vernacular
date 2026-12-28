/* eslint-disable no-magic-numbers -- the places and sizes of the sample openings */
import { houseProject } from '../bay/bay-house-test-support'
import { boxRoof } from '../commands/testing/box-roof'
import {
  BUILTIN_ELEMENT_KINDS,
  OPENING_NODE_PREFIX,
  builtinCladdingPatterns,
  createFloor,
  createOpening,
  deriveSceneGraph,
  getEntry,
  openingStoneChoice,
  openingStoneStates,
  openingStoneStatesOfGraph,
  outdoorFaces,
  surfaceKey,
  treatmentForPattern,
} from '../index'
import type { OpeningStoneState, SceneGraph, SurfaceRef, SurfaceTreatment } from '../index'
import type { Roof } from '../model/roof'
import type { Floor, Opening, Project, Wall } from '../model/types'
import { expectedStones, type Extent } from './opening-stone-boxes-test-support'
import type { OpeningStoneInput } from './opening-stones'
import { HOUSE_WALLS } from './outdoor-faces-test-support'

export const GROUND = 'ground'
export const UPPER = 'upper'

/** Where the stones of the sample window lie along the wall when nothing shortens them. */
export const PLAIN = { sill: [-550, 550], lintel: [-600, 600] } as const

export function cladding(patternId: string): SurfaceTreatment {
  const pattern = getEntry(builtinCladdingPatterns, patternId)
  if (!pattern) throw new Error(`No cladding named ${patternId}`)
  return treatmentForPattern(pattern)
}

export function paintOf(
  ...entries: readonly (readonly [SurfaceRef, SurfaceTreatment])[]
): NonNullable<Project['paint']> {
  return Object.fromEntries(entries.map(([ref, treatment]) => [surfaceKey(ref), treatment]))
}

export function storyPaint(treatment: SurfaceTreatment, floorId = GROUND) {
  return paintOf([{ kind: 'story-exterior', floorId }, treatment])
}

/** The story of the ground floor in coursed stone. */
export function stoneStory() {
  return storyPaint(cladding('coursed-stone'))
}

/** A window 1000 by 1200 with its bottom 900 above the floor, on the south wall at 3000. */
export function windowWith(changes: Partial<Opening> = {}): Opening {
  const window = createOpening({
    id: 'w',
    type: 'double-hung-window',
    hostWallId: 'south',
    position: 3000,
    width: 1000,
    height: 1200,
    sillHeight: 900,
  })
  return { ...window, ...changes }
}

export function doorWith(changes: Partial<Opening> = {}): Opening {
  return windowWith({
    id: 'door',
    type: 'single-swing-door',
    width: 900,
    height: 2032,
    sillHeight: 0,
    ...changes,
  })
}

export function storyOf(
  openings: readonly Opening[],
  walls: readonly Wall[] = HOUSE_WALLS,
  floorId = GROUND,
): Floor {
  const floor = createFloor(floorId, { id: floorId, walls: [...walls] })
  return { ...floor, openings: [...openings] }
}

export function graphOf(project: Project): SceneGraph {
  return deriveSceneGraph(project, BUILTIN_ELEMENT_KINDS)
}

export interface StoryCase {
  openings?: readonly Opening[]
  walls?: readonly Wall[]
  paint?: Project['paint']
  roomRecords?: NonNullable<Project['roomRecords']>
}

export function projectOf({
  openings = [windowWith()],
  walls = HOUSE_WALLS,
  paint,
  roomRecords = [],
}: StoryCase): Project {
  return { ...houseProject(storyOf(openings, walls)), paint, roomRecords }
}

/** The sample window on a ground story in stone paint and, under the same id, on a bare one above. */
export function twoStoriesWithOneOpeningId(): Project {
  const project = projectOf({ paint: stoneStory() })
  const upper = storyOf([windowWith()], HOUSE_WALLS, UPPER)
  return { ...project, floors: [...project.floors, upper] }
}

export function statesOf(story: StoryCase) {
  const project = projectOf(story)
  return openingStoneStatesOfGraph(graphOf(project), project.paint)
}

export function stateOf(
  states: ReadonlyMap<string, OpeningStoneState>,
  openingId = 'w',
): OpeningStoneState {
  const state = states.get(`${OPENING_NODE_PREFIX}${openingId}`)
  if (!state) throw new Error(`No stone state for the opening ${openingId}`)
  return state
}

/** What the stones of the ground floor are found from, as the scene graph of a project has it. */
export function storyInputOf(project: Project): OpeningStoneInput {
  const graph = graphOf(project)
  const [geometry] = graph.planGeometry ?? []
  if (!geometry) throw new Error('The house has plan geometry')
  return {
    floorId: GROUND,
    walls: graph.walls,
    openings: graph.openings,
    faces: outdoorFaces(geometry),
    paint: project.paint,
  }
}

/** The states of the ground floor from its parts, without the scene graph around them. */
export function statesFromParts(project: Project) {
  return openingStoneStates(storyInputOf(project))
}

interface ExpectedState {
  side?: 'left' | 'right'
  masonry?: boolean
  type?: string
  stored?: Pick<Opening, 'sill' | 'lintel'>
  /** Where each expected stone lies along the wall; a part that is absent here has no stone. */
  sill?: Extent
  lintel?: Extent
  /** The heights of the stones, where the opening is not the window. */
  up?: { sill?: Extent; lintel?: Extent }
}

const ACROSS = {
  sill: { right: [-90, -50], left: [50, 90] },
  lintel: { right: [-70, -50], left: [50, 70] },
} as const

const WINDOW_UP = { sill: [765, 900], lintel: [2100, 2303] } as const

/** The state of an opening with the registry stones on a wall 100 thick. */
export function expectedState({
  side = 'right',
  masonry = true,
  type = 'double-hung-window',
  stored = {},
  sill,
  lintel,
  up,
}: ExpectedState): OpeningStoneState {
  const boxOf = (part: 'sill' | 'lintel', along: Extent) => ({
    along,
    up: up?.[part] ?? WINDOW_UP[part],
    across: ACROSS[part][side],
  })
  return {
    side,
    masonry,
    choice: openingStoneChoice({ type, ...stored }, masonry),
    stones: expectedStones({
      ...(sill ? { sill: boxOf('sill', sill) } : {}),
      ...(lintel ? { lintel: boxOf('lintel', lintel) } : {}),
    }),
  }
}

/** The house is 8000 by 6000 with walls 150 thick and 2700 high, so their outer faces are 75 out. */
const HOUSE = { widthMm: 8000, depthMm: 6000 }

/** A hip roof on the center lines of the walls, so it falls outward across each of them. */
export function roofAt(plateHeight: number, pitch = 0.5): Roof {
  return { ...boxRoof('roof', { ...HOUSE, pitch }), plateHeight }
}

/** As the roof tools draw it: the outline, and so the plate line, on the outer faces of the walls. */
export function roofFromTheOuterFaces(overhang = 400): Roof {
  const outer = { westMm: -75, southMm: -75, widthMm: 8150, depthMm: 6150 }
  return { ...boxRoof('roof', { ...outer, pitch: 0.5, overhang }), plateHeight: 2700 }
}

/** The same roof with a box gutter 100 deep on its south eave, of which the floor is at 2400. */
export function roofWithASouthGutter(width: number): Roof {
  const roof = roofFromTheOuterFaces()
  const gutter = { kind: 'box' as const, width, depth: 100, liner: 'copper' as const }
  const outline = roof.outline.map((edge) =>
    edge.id === 'roof-south' ? { ...edge, gutter } : edge,
  )
  return { ...roof, outline }
}

/** `roofAt` with its south east corner moved north, so the south eave is out of square. */
export function roofOutOfSquare(plateHeight: number, northMm: number): Roof {
  const roof = roofAt(plateHeight)
  const outline = roof.outline.map((edge) => {
    if (edge.id !== 'roof-east') return edge
    return { ...edge, start: { ...edge.start, y: edge.start.y + northMm } }
  })
  return { ...roof, outline }
}

/** `roofAt` with gables east and west, so the top of the east wall rises from the south. */
export function roofThatRisesAlongTheEastWall(plateHeight: number): Roof {
  return withGables(roofAt(plateHeight), ['roof-east', 'roof-west'])
}

export function withGables(roof: Roof, edgeIds: readonly string[]): Roof {
  const outline = roof.outline.map((edge) =>
    edgeIds.includes(edge.id) ? { ...edge, kind: 'gable' as const } : edge,
  )
  return { ...roof, outline }
}

/** A roof with gables west and east over x 3800 to 4200 only, with its rakes 100 farther out. */
export function roofOverTheMiddleOfTheWindow(): Roof {
  const strip = { westMm: 3800, southMm: -75, widthMm: 400, depthMm: 6150 }
  const roof = boxRoof('roof', { ...strip, pitch: 0.5, overhang: 100 })
  return withGables({ ...roof, plateHeight: 2700 }, ['roof-west', 'roof-east'])
}

/** A roof from the outer faces of the walls over the east end of the house only, from x 4500. */
export function roofOverTheEastEnd(pitch = 0.5): Roof {
  const end = { westMm: 4500, southMm: -75, widthMm: 3575, depthMm: 6150 }
  return { ...boxRoof('roof', { ...end, pitch, overhang: 400 }), plateHeight: 2700 }
}
