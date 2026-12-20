import {
  BUILTIN_ELEMENT_KINDS,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  floorStoryCover,
  type Floor,
  type Point,
  type Project,
  type Wall,
} from '../../core'

// The invented building of the `edge-courtyard-roof` scene: a one-story Victorian house, 8000 by
// 6000 mm on its wall center lines, with a walled yard on its far side. The yard shares the back
// wall of the house and has three garden walls of its own, so it sits on the edge of the story. The
// roof is the cover of the story over the house rooms alone, a hip with its eave one overhang past
// the outer faces, so the yard and its garden walls stay bare. Walls are 200 mm thick.

const WALL_THICKNESS_MM = 200
const CEILING_HEIGHT_MM = 2700
const GROUND_FLOOR_ID = 'ground'
const HOUSE_WIDTH_MM = 8000
const HOUSE_DEPTH_MM = 6000
const YARD_DEPTH_MM = 4000
const GRADE_BELOW_FLOOR_MM = 600
const YARD_CENTER: Point = { x: HOUSE_WIDTH_MM / 2, y: HOUSE_DEPTH_MM + YARD_DEPTH_MM / 2 }

const HOUSE_OUTLINE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: HOUSE_WIDTH_MM, y: 0 },
  { x: HOUSE_WIDTH_MM, y: HOUSE_DEPTH_MM },
  { x: 0, y: HOUSE_DEPTH_MM },
]

/** The garden walls, running from the back wall of the house round the yard and back to it. */
const YARD_RUN: readonly Point[] = [
  { x: 0, y: HOUSE_DEPTH_MM },
  { x: 0, y: HOUSE_DEPTH_MM + YARD_DEPTH_MM },
  { x: HOUSE_WIDTH_MM, y: HOUSE_DEPTH_MM + YARD_DEPTH_MM },
  { x: HOUSE_WIDTH_MM, y: HOUSE_DEPTH_MM },
]

function wallRun(corners: readonly Point[], prefix: string): Wall[] {
  return corners.slice(0, -1).map((start, index) =>
    createWall(start, corners[index + 1] as Point, {
      id: `${prefix}-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

function groundFloor(): Floor {
  return createFloor('Ground', {
    id: GROUND_FLOOR_ID,
    defaultCeilingHeight: CEILING_HEIGHT_MM,
    walls: [
      ...wallRun([...HOUSE_OUTLINE, HOUSE_OUTLINE[0] as Point], 'house'),
      ...wallRun(YARD_RUN, 'yard'),
    ],
  })
}

/** The walled yard, tagged as open to the sky. */
function yardRecord(): NonNullable<Project['roomRecords']>[number] {
  return {
    id: 'yard',
    floorId: GROUND_FLOOR_ID,
    boundary: [],
    anchor: YARD_CENTER,
    purpose: 'courtyard',
  }
}

/** The whole invented building, roofed by the cover of its ground floor. */
export function edgeCourtyardProject(): Project {
  const bare: Project = {
    ...createEmptyProject({
      name: 'Edge courtyard harness',
      units: 'metric',
      period: 'victorian',
      appVersion: 'harness',
    }),
    floors: [groundFloor()],
    roomRecords: [yardRecord()],
    site: { gradeElevation: -GRADE_BELOW_FLOOR_MM },
  }
  const cover = floorStoryCover(bare, GROUND_FLOOR_ID)
  const roofs = 'roofs' in cover ? cover.roofs : []
  return { ...bare, floors: bare.floors.map((floor) => ({ ...floor, roofs })) }
}

/** The edge courtyard fixture, spread into `HARNESS_FIXTURES`. */
export const EDGE_COURTYARD_HARNESS_FIXTURES = {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- scene id is a URL query value, not a code identifier
  'edge-courtyard-roof': deriveSceneGraph(edgeCourtyardProject(), BUILTIN_ELEMENT_KINDS),
} as const
