import { polygonArea } from '../geometry/polygon'
import { createFloor } from '../model/factories'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Porch } from '../model/porch'
import type { Floor, Point, Project } from '../model/types'
import { createPorch } from '../porch/create-porch'
import { createRoof } from './create-roof'
import { placedRoofBodies, type PlacedRoofBody } from './placed-roof-bodies'
import { eavePlanes } from './roof-body'
import { eaveHeightPlane, type OwnedSurface } from './roof-hidden-regions'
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
/** How far a region vertex may sit from an expected corner. */
export const VERTEX_TOLERANCE_MM = 1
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

/** One corner of a roof outline, with the kind of the edge that starts there. */
export interface Corner {
  point: Point
  kind: RoofEdgeKind
}

/** A roof of the sample pitch and overhangs whose edges start at the given corners, in order. */
export function roofOfCorners(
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

/**
 * A gable body whose north wall, on y = 1000 from x = 4000 to x = -1000, crosses the hip of the
 * main roof at x = 1000 and the west wall of main at x = 0. Its own ridge is on x = 1500.
 */
export function gableAcrossHipRoof(): Roof {
  return roofOfCorners('roof-gable', [
    { point: { x: -1000, y: -1000 }, kind: 'gable' },
    { point: { x: 4000, y: -1000 }, kind: 'eave' },
    { point: { x: 4000, y: SHORT_GABLE_NORTH_Y_MM }, kind: 'gable' },
    { point: { x: -1000, y: SHORT_GABLE_NORTH_Y_MM }, kind: 'eave' },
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

/** A bay with no overhang, id `roof-bay`, whose front is 600 deep and stays under the main eave. */
export function shallowBayRoof(): Roof {
  return roofOfCorners(
    'roof-bay',
    [
      { point: { x: 0, y: 0 }, kind: 'eave' },
      { point: { x: 600, y: -600 }, kind: 'eave' },
      { point: { x: 2400, y: -600 }, kind: 'eave' },
      { point: { x: 3000, y: 0 }, kind: 'abutting' },
    ],
    0,
  )
}

/** A gable wing that runs through the wall of the main roof above it, id `roof-wing`. */
export function wingThroughWallRoof(): Roof {
  return roofOfCorners('roof-wing', [
    { point: { x: 3000, y: 5000 }, kind: 'gable' },
    { point: { x: 7000, y: 5000 }, kind: 'eave' },
    { point: { x: 7000, y: 10000 }, kind: 'gable' },
    { point: { x: 3000, y: 10000 }, kind: 'eave' },
  ])
}

/**
 * A hip roof 10 m by 6 m, no overhang, whose south eave bends inward at (5000, 0), so that its
 * east end sits `drop` north of the line from the west end.
 */
export function bentEaveRoof(drop: number): Roof {
  return roofOfCorners(
    'roof-bent',
    [
      { point: { x: 0, y: 0 }, kind: 'eave' },
      { point: { x: 5000, y: 0 }, kind: 'eave' },
      { point: { x: 10000, y: drop }, kind: 'eave' },
      { point: { x: 10000, y: 6000 }, kind: 'eave' },
      { point: { x: 0, y: 6000 }, kind: 'eave' },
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

/**
 * The second leg with its west wall out of line: from (-offset, 0) to (offset, 10000), crossing
 * the line of the west wall of the first leg at y = 5000, as a traced wall does.
 */
export function legBRoofWithWestWallOutOfLine(offset: number): Roof {
  return roofOfCorners('roof-leg-b', [
    { point: { x: -offset, y: 0 }, kind: 'eave' },
    { point: { x: LEG_B_WIDTH_MM, y: 0 }, kind: 'eave' },
    { point: { x: LEG_B_WIDTH_MM, y: LEG_B_DEPTH_MM }, kind: 'eave' },
    { point: { x: offset, y: LEG_B_DEPTH_MM }, kind: 'eave' },
  ])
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

/**
 * The sample porch with no plate height, so its roof takes the wall height of its floor, 2700, and
 * stands above the eave of the main roof beyond the wall.
 */
export function wallHeightPorch(overrides: Partial<Porch> = {}): Porch {
  const porch = joinedSamplePorch(overrides)
  delete porch.plateHeight
  return porch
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

/** Floors `ground` (elevation 0) with the given roofs, and `upper` (3000) with the main roof. */
export function underMain(lowerRoofs: Roof[]): Pick<Project, 'floors'> {
  return {
    floors: [
      sampleFloor('ground', 0, { roofs: lowerRoofs }),
      sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [mainRoof()] }),
    ],
  }
}

/** One floor at elevation 0 that holds every roof and porch given. */
export function oneStory(roofs: Roof[], porches: Porch[] = []): Pick<Project, 'floors'> {
  return { floors: [sampleFloor('ground', 0, { roofs, porches })] }
}

/** The placed body of the roof with the given id. */
export function placedOf(project: Pick<Project, 'floors'>, roofId: string): PlacedRoofBody {
  const found = placedRoofBodies(project).find(({ body }) => body.roof.id === roofId)
  if (found === undefined) throw new Error(`no placed body ${roofId}`)
  return found
}

/** The eave plane of the given edge of a placed body, as a surface that body owns. */
export function surfaceOf(owner: PlacedRoofBody, edgeId: string): OwnedSurface {
  const plane = eavePlanes(owner.body.roof).find((candidate) => candidate.edgeId === edgeId)
  if (plane === undefined) throw new Error(`no eave plane ${edgeId}`)
  return { plane: eaveHeightPlane(owner, plane), order: owner.order }
}

/** The summed area of the regions. */
export function totalArea(regions: readonly Point[][]): number {
  return regions.reduce((sum, region) => sum + polygonArea(region), 0)
}

/** Whether the region has a vertex within the tolerance of the expected corner. */
export function hasVertexNear(region: readonly Point[], expected: Point): boolean {
  return region.some(
    (vertex) =>
      Math.abs(vertex.x - expected.x) <= VERTEX_TOLERANCE_MM &&
      Math.abs(vertex.y - expected.y) <= VERTEX_TOLERANCE_MM,
  )
}
