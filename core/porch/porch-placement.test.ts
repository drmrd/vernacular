import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import type { Point, Project, RoomRecord } from '../model/types'
import { porchPlacement, type PorchPlacement } from './porch-placement'
import { acceptedPorch } from './porch-rules'
import { FRONT_FACE_Y_MM, storyWalls } from './porch-story-test-support'
import { startingPorch } from './starting-porch'

const FLOOR_ID = 'ground'
const PORCH_SPAN = [1000, 7000] as const
const PORCH_FAR_Y_MM = -2500
const REACH_INTO_THE_WALL_MM = 300
const STRIP_UNDER_ONE_MM = 0.5

function rectangle(span: readonly [number, number], nearY: number, farY: number): Point[] {
  const [left, right] = span
  return [
    { x: left, y: nearY },
    { x: right, y: nearY },
    { x: right, y: farY },
    { x: left, y: farY },
  ]
}

const FRONT_PORCH = rectangle(PORCH_SPAN, FRONT_FACE_Y_MM, PORCH_FAR_Y_MM)

function storyProject(floorPeriod?: string): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: FLOOR_ID, walls: storyWalls() })
  project.floors = [floorPeriod === undefined ? floor : { ...floor, periodOverride: floorPeriod }]
  return project
}

/** A record of the story's room that redraws it as a small zone far from the front wall. */
function redrawnRoomRecord(): RoomRecord {
  return {
    id: 'ground-room',
    floorId: FLOOR_ID,
    boundary: storyWalls().map((wall) => ({ wallId: wall.id })),
    customPolygon: rectangle([3000, 5000], 3000, 4000),
  }
}

function placed(placement: PorchPlacement): Porch {
  if (!('porch' in placement)) throw new Error(`Expected a porch, got ${placement.refusal}`)
  return placement.porch
}

function porchBuiltFor(
  project: Project,
  corners: Point[],
  built: Pick<Porch, 'id'> & { period: string },
) {
  const floor = project.floors[0]
  if (floor === undefined) throw new Error('The story project has a floor')
  return acceptedPorch(
    startingPorch({ id: built.id, corners, walls: floor.walls, period: built.period }),
  )
}

function sortedCorners(porch: Porch): string[] {
  return porch.outline.map((edge) => `${edge.start.x},${edge.start.y}`).sort()
}

describe('porchPlacement', () => {
  it('gives the starting porch that the rules keep, for the front-wall rectangle', () => {
    const project = storyProject()

    const porch = placed(porchPlacement(project, FLOOR_ID, FRONT_PORCH))

    expect(porch).toEqual(
      porchBuiltFor(project, FRONT_PORCH, { id: porch.id, period: 'victorian' }),
    )
  })

  it('builds the porch for the period of the floor when the floor overrides the project period', () => {
    const project = storyProject('postwar')

    const porch = placed(porchPlacement(project, FLOOR_ID, FRONT_PORCH))

    expect(porch).toEqual(porchBuiltFor(project, FRONT_PORCH, { id: porch.id, period: 'postwar' }))
    expect(porch.roof).toBeUndefined()
  })

  it('names a floor the project lacks', () => {
    expect(porchPlacement(storyProject(), 'no-such-floor', FRONT_PORCH)).toEqual({
      refusal: 'no-floor',
    })
  })

  it('names corners on a line as a rectangle where no porch fits', () => {
    const onALine: Point[] = [1000, 3000, 5000, 7000].map((x) => ({ x, y: FRONT_FACE_Y_MM }))

    expect(porchPlacement(storyProject(), FLOOR_ID, onALine)).toEqual({
      refusal: 'no-porch-fits',
    })
  })

  it('names a rectangle half a millimeter deep as a rectangle where no porch fits', () => {
    const sliver = rectangle(PORCH_SPAN, FRONT_FACE_Y_MM, FRONT_FACE_Y_MM - STRIP_UNDER_ONE_MM)

    expect(porchPlacement(storyProject(), FLOOR_ID, sliver)).toEqual({
      refusal: 'no-porch-fits',
    })
  })

  it('cuts a rectangle that reaches into the room off at the face of the wall', () => {
    const intoTheWall = rectangle(
      PORCH_SPAN,
      PORCH_FAR_Y_MM,
      FRONT_FACE_Y_MM + REACH_INTO_THE_WALL_MM,
    )

    const porch = placed(porchPlacement(storyProject(), FLOOR_ID, intoTheWall))

    // The room reaches to y = -100 here, so the part of the rectangle from y = -100 to 200 is cut
    // off and the porch is the front rectangle, with the edge on the wall face attached.
    expect(sortedCorners(porch)).toEqual(
      sortedCorners(placed(porchPlacement(storyProject(), FLOOR_ID, FRONT_PORCH))),
    )
    expect(porch.outline.filter((edge) => edge.kind === 'attached')).toHaveLength(1)
  })

  it('refuses a rectangle that lies inside the room', () => {
    const inTheRoom = rectangle([2000, 4000], 2000, 4000)

    expect(porchPlacement(storyProject(), FLOOR_ID, inTheRoom)).toEqual({
      refusal: 'inside-the-house',
    })
  })

  it('places a rectangle that overlaps the house by a strip under a millimeter', () => {
    const grazing = rectangle(PORCH_SPAN, FRONT_FACE_Y_MM + STRIP_UNDER_ONE_MM, PORCH_FAR_Y_MM)

    expect(porchPlacement(storyProject(), FLOOR_ID, grazing)).toHaveProperty('porch')
  })

  it('places a rectangle that overlaps the house by exactly a strip as deep as a join', () => {
    const atTheLimit = rectangle(PORCH_SPAN, FRONT_FACE_Y_MM + JOIN_DISTANCE_MM, PORCH_FAR_Y_MM)

    expect(porchPlacement(storyProject(), FLOOR_ID, atTheLimit)).toHaveProperty('porch')
  })

  it('measures the overlap against the room as its record redraws it', () => {
    const project = storyProject()
    project.roomRecords = [redrawnRoomRecord()]
    const intoTheWall = rectangle(
      PORCH_SPAN,
      PORCH_FAR_Y_MM,
      FRONT_FACE_Y_MM + REACH_INTO_THE_WALL_MM,
    )

    expect(porchPlacement(project, FLOOR_ID, intoTheWall)).toHaveProperty('porch')
  })
})
