import {
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createOpening,
  createWall,
  type FurnitureInstance,
  type NewFurnitureOptions,
  type Opening,
  type Point,
  type Project,
  type Wall,
} from '../core'
import { InMemoryProjectStore, type ProjectStore } from '../storage'
import { version as appVersion } from '../package.json'

// The sample house of the fade-by-distance try-out (issue #744, a local spike that is
// never merged). It opens by itself under `?fade-try-out=1`, held in memory only, so the
// try-out never reads or writes a stored project. The plan follows the flush-ell test
// fixture of the exterior-run work (core/scene/wall-runs-test-fixtures.ts): a 10 m by 4 m
// main block, an ell 4 m by 3 m flush with the west end of its long south wall, so that
// wall has an exterior run only from 4 m to 10 m. A partition at the middle of the block
// makes two rooms; doors, windows, and chairs give the inside something to look at.
// Plan y runs north; the long south wall is the street front.

/** The id the in-memory store holds the sample house under. */
export const FADE_TRY_OUT_PROJECT_ID = 'fade-try-out'

const WALL_THICKNESS_MM = 114
const DOOR = 'single-swing-door'
const WINDOW = 'double-hung-window'

interface WallSpec {
  id: string
  start: Point
  end: Point
}

const WALLS: WallSpec[] = [
  { id: 'long-south', start: { x: 0, y: 0 }, end: { x: 10_000, y: 0 } },
  { id: 'east', start: { x: 10_000, y: 0 }, end: { x: 10_000, y: 4000 } },
  { id: 'north', start: { x: 10_000, y: 4000 }, end: { x: 0, y: 4000 } },
  { id: 'west', start: { x: 0, y: 4000 }, end: { x: 0, y: 0 } },
  { id: 'ell-west', start: { x: 0, y: 0 }, end: { x: 0, y: -3000 } },
  { id: 'ell-south', start: { x: 0, y: -3000 }, end: { x: 4000, y: -3000 } },
  { id: 'ell-east', start: { x: 4000, y: -3000 }, end: { x: 4000, y: 0 } },
  { id: 'partition', start: { x: 5000, y: 0 }, end: { x: 5000, y: 4000 } },
]

interface OpeningSpec {
  id: string
  type: string
  hostWallId: string
  position: number
  width: number
}

const OPENINGS: OpeningSpec[] = [
  { id: 'front-door', type: DOOR, hostWallId: 'long-south', position: 7500, width: 900 },
  { id: 'ell-door', type: DOOR, hostWallId: 'long-south', position: 2000, width: 900 },
  { id: 'partition-door', type: DOOR, hostWallId: 'partition', position: 2000, width: 900 },
  { id: 'front-window', type: WINDOW, hostWallId: 'long-south', position: 9200, width: 900 },
  { id: 'ell-window', type: WINDOW, hostWallId: 'ell-south', position: 2000, width: 1200 },
  { id: 'ell-side-window', type: WINDOW, hostWallId: 'ell-west', position: 1500, width: 900 },
  { id: 'east-window', type: WINDOW, hostWallId: 'east', position: 2000, width: 1200 },
  { id: 'north-window-east', type: WINDOW, hostWallId: 'north', position: 2500, width: 1200 },
  { id: 'north-window-west', type: WINDOW, hostWallId: 'north', position: 7500, width: 1200 },
  { id: 'west-window', type: WINDOW, hostWallId: 'west', position: 2000, width: 900 },
]

// The starter pack's example chair (public/packs/vernacular-starter-1.0.0).
const CHAIR: Omit<NewFurnitureOptions, 'position'> = {
  assetRef: {
    scope: 'pack:vernacular-starter@1.0.0',
    contentHash: '8a8a0cafbecb2446278c8b61e275c1ac78373a7ccd59ddd5ac7684bf1388341e',
  },
  footprint: { width: 500, depth: 520 },
  height: 800,
  name: 'Example chair',
}

interface ChairSpec {
  id: string
  position: Point
  rotation: number
}

// The first two chairs stand against an exterior run (within the attachment tolerance of
// its inner face), so they fade with it (ADR-0145); the others stand free in the rooms.
const CHAIRS: ChairSpec[] = [
  { id: 'chair-at-front-wall', position: { x: 8500, y: 330 }, rotation: 0 },
  { id: 'chair-at-north-wall', position: { x: 2500, y: 3670 }, rotation: 180 },
  { id: 'chair-east-room-a', position: { x: 7000, y: 2000 }, rotation: 90 },
  { id: 'chair-east-room-b', position: { x: 8000, y: 2000 }, rotation: 270 },
  { id: 'chair-west-room', position: { x: 2500, y: 2000 }, rotation: 45 },
  { id: 'chair-ell', position: { x: 2000, y: -1500 }, rotation: 0 },
]

function walls(): Wall[] {
  return WALLS.map((spec) =>
    createWall(spec.start, spec.end, { id: spec.id, thickness: WALL_THICKNESS_MM }),
  )
}

function openings(): Opening[] {
  return OPENINGS.map((spec) => createOpening(spec))
}

function chairs(): FurnitureInstance[] {
  return CHAIRS.map((spec) => createFurnitureInstance({ ...CHAIR, ...spec }))
}

/** The sample house as an ordinary project with one ground floor. */
export function fadeTryOutHouse(): Project {
  const project = createEmptyProject({
    name: 'Fade try-out sample house',
    units: 'imperial',
    period: 'modern',
    appVersion,
  })
  const floor = createFloor('Ground', { walls: walls() })
  return { ...project, floors: [{ ...floor, openings: openings(), furniture: chairs() }] }
}

/** An in-memory store that holds only the sample house, so nothing stored is touched. */
export async function resolveFadeTryOutStore(): Promise<ProjectStore> {
  const store = new InMemoryProjectStore()
  await store.save(FADE_TRY_OUT_PROJECT_ID, fadeTryOutHouse())
  return store
}
