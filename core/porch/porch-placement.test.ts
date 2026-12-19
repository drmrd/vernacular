import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Point, Project } from '../model/types'
import { porchPlacement, type PorchPlacement } from './porch-placement'
import { acceptedPorch } from './porch-rules'
import { startingPorch } from './starting-porch'

const WALL_THICKNESS_MM = 200
const STORY_WIDTH_MM = 8000
const STORY_DEPTH_MM = 6000
const FRONT_FACE_Y_MM = -100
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
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: STORY_WIDTH_MM, y: 0 },
    { x: STORY_WIDTH_MM, y: STORY_DEPTH_MM },
    { x: 0, y: STORY_DEPTH_MM },
  ]
  const walls = corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length] as Point, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: FLOOR_ID, walls })
  project.floors = [floorPeriod === undefined ? floor : { ...floor, periodOverride: floorPeriod }]
  return project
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

  it('refuses a rectangle that reaches into the room', () => {
    const intoTheWall = rectangle(
      PORCH_SPAN,
      PORCH_FAR_Y_MM,
      FRONT_FACE_Y_MM + REACH_INTO_THE_WALL_MM,
    )

    expect(porchPlacement(storyProject(), FLOOR_ID, intoTheWall)).toEqual({
      refusal: 'inside-the-house',
    })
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
})
