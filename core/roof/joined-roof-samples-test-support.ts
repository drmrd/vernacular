import { createFloor } from '../model/factories'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Porch } from '../model/porch'
import type { Floor, Point, Project } from '../model/types'
import { createPorch } from '../porch/create-porch'
import { createRoof } from './create-roof'
import {
  SAMPLE_OVERHANG_MM,
  SAMPLE_PITCH,
  SAMPLE_PLATE_HEIGHT_MM,
  SAMPLE_RAKE_OVERHANG_MM,
  sampleRoof,
} from './roof-samples-test-support'

/** The elevation of the upper floor of the two-story sample. */
export const UPPER_FLOOR_ELEVATION_MM = 3000
/** The ceiling height of every floor of the sample buildings. */
export const SAMPLE_CEILING_HEIGHT_MM = 2700
/** The roof plate of the sample porch above its host floor. */
export const JOINED_PORCH_PLATE_HEIGHT_MM = 2150

const MAIN_RIDGE_END_Y_MM = 3000
const SHORT_GABLE_NORTH_Y_MM = 1000
const LEG_A_WIDTH_MM = 10000
const LEG_A_DEPTH_MM = 6000
const LEG_B_WIDTH_MM = 4000
const LEG_B_DEPTH_MM = 10000
const PORCH_PITCH = 0.25
const PORCH_OVERHANG_MM = 300
const PORCH_DECK_DROP_MM = 450

interface Corner {
  point: Point
  kind: RoofEdgeKind
}

/** A roof of the sample pitch and overhangs whose edges start at the given corners, in order. */
function roofOfCorners(
  id: string,
  corners: readonly Corner[],
  overhang = SAMPLE_OVERHANG_MM,
): Roof {
  const sides = ['south', 'east', 'north', 'west']
  return createRoof({
    id,
    edges: corners.map(({ point, kind }, index) => ({
      id: sides[index] ?? `edge-${index}`,
      start: point,
      kind,
    })),
    pitch: SAMPLE_PITCH,
    overhang,
    rakeOverhang: overhang === 0 ? 0 : SAMPLE_RAKE_OVERHANG_MM,
    plateHeight: SAMPLE_PLATE_HEIGHT_MM,
  })
}

/** An all-eave rectangle from the origin. */
function eaveRectangle(id: string, width: number, depth: number): Roof {
  return roofOfCorners(id, [
    { point: { x: 0, y: 0 }, kind: 'eave' },
    { point: { x: width, y: 0 }, kind: 'eave' },
    { point: { x: width, y: depth }, kind: 'eave' },
    { point: { x: 0, y: depth }, kind: 'eave' },
  ])
}

/** The sample hip, 10 m by 6 m, id `roof-sample`. */
export function mainRoof(): Roof {
  return sampleRoof()
}

/** A gable body across the south face of the main roof, id `roof-gable`. */
export function crossGableRoof(northY = MAIN_RIDGE_END_Y_MM): Roof {
  return roofOfCorners('roof-gable', [
    { point: { x: 3000, y: -1000 }, kind: 'gable' },
    { point: { x: 7000, y: -1000 }, kind: 'eave' },
    { point: { x: 7000, y: northY }, kind: 'gable' },
    { point: { x: 3000, y: northY }, kind: 'eave' },
  ])
}

/** The cross gable with its north edge at y = 1000, so it stops short of the main ridge. */
export function shortGableRoof(): Roof {
  return crossGableRoof(SHORT_GABLE_NORTH_Y_MM)
}

/** A gable wing south of the main roof, id `roof-wing`, to sit on the floor below. */
export function wingRoof(): Roof {
  return roofOfCorners('roof-wing', [
    { point: { x: 3000, y: 6000 }, kind: 'abutting' },
    { point: { x: 7000, y: 6000 }, kind: 'eave' },
    { point: { x: 7000, y: 10000 }, kind: 'gable' },
    { point: { x: 3000, y: 10000 }, kind: 'eave' },
  ])
}

/** A bay with no overhang, id `roof-bay`, to sit on the floor below. */
export function bayRoof(): Roof {
  return roofOfCorners(
    'roof-bay',
    [
      { point: { x: 0, y: 0 }, kind: 'eave' },
      { point: { x: 900, y: -900 }, kind: 'eave' },
      { point: { x: 2100, y: -900 }, kind: 'eave' },
      { point: { x: 3000, y: 0 }, kind: 'abutting' },
    ],
    0,
  )
}

/** The first leg of an L-shaped story, (0, 0) to (10000, 6000). */
export function legARoof(): Roof {
  return eaveRectangle('roof-leg-a', LEG_A_WIDTH_MM, LEG_A_DEPTH_MM)
}

/** The second leg of an L-shaped story, (0, 0) to (4000, 10000). */
export function legBRoof(): Roof {
  return eaveRectangle('roof-leg-b', LEG_B_WIDTH_MM, LEG_B_DEPTH_MM)
}

/** A porch roofed over (2000, -2000) to (8000, 0), attached to the house along its north edge. */
export function joinedSamplePorch(overrides: Partial<Porch> = {}): Porch {
  const porch = createPorch({
    id: 'porch-joined',
    edges: [
      { id: 'south', start: { x: 2000, y: -2000 } },
      { id: 'east', start: { x: 8000, y: -2000 } },
      { id: 'north', start: { x: 8000, y: 0 }, kind: 'attached' },
      { id: 'west', start: { x: 2000, y: 0 } },
    ],
    deckDrop: PORCH_DECK_DROP_MM,
    plateHeight: JOINED_PORCH_PLATE_HEIGHT_MM,
    roof: { pitch: PORCH_PITCH, overhang: PORCH_OVERHANG_MM },
  })
  return { ...porch, ...overrides }
}

/** A floor of the sample ceiling height that holds the given roofs and porches. */
export function sampleFloor(
  id: string,
  elevation: number,
  contents: { roofs?: Roof[]; porches?: Porch[] } = {},
): Floor {
  const floor = createFloor(id, {
    id,
    elevation,
    defaultCeilingHeight: SAMPLE_CEILING_HEIGHT_MM,
  })
  return {
    ...floor,
    ...(contents.roofs ? { roofs: contents.roofs } : {}),
    ...(contents.porches ? { porches: contents.porches } : {}),
  }
}

/** Floors `ground` (elevation 0) with the wing and the bay, and `upper` (3000) with the main roof. */
export function twoStory(): Pick<Project, 'floors'> {
  return {
    floors: [
      sampleFloor('ground', 0, { roofs: [wingRoof(), bayRoof()] }),
      sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [mainRoof()] }),
    ],
  }
}

/** One floor at elevation 0 that holds every roof and porch given. */
export function oneStory(roofs: Roof[], porches: Porch[] = []): Pick<Project, 'floors'> {
  return { floors: [sampleFloor('ground', 0, { roofs, porches })] }
}
