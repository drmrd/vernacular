import { describe, expect, it } from 'vitest'
import { polygonArea } from '../geometry/polygon'
import type { Roof } from '../model/roof'
import { placedRoofBodies } from './placed-roof-bodies'
import {
  JOINED_PORCH_PLATE_HEIGHT_MM,
  UPPER_FLOOR_ELEVATION_MM,
  bayRoof,
  joinedSamplePorch,
  legARoof,
  legBRoof,
  mainRoof,
  oneStory,
  sampleFloor,
  twoStory,
  wallHeightPorch,
  wingRoof,
} from './joined-roof-samples-test-support'
import { sampleRoof, sampleRoofWithoutPlateHeight } from './roof-samples-test-support'

const SHORT_CEILING_MM = 2500

function idsOf(project: Parameters<typeof placedRoofBodies>[0]): string[] {
  return placedRoofBodies(project).map((placed) => placed.body.roof.id)
}

describe('placedRoofBodies', () => {
  it('gives each body the elevation and the id of the floor that holds it', () => {
    const placed = placedRoofBodies(twoStory())

    const summary = placed.map(({ body, elevation, floorId }) => [body.roof.id, elevation, floorId])
    expect(summary).toEqual([
      [wingRoof().id, 0, 'ground'],
      [bayRoof().id, 0, 'ground'],
      [mainRoof().id, UPPER_FLOOR_ELEVATION_MM, 'upper'],
    ])
  })

  it('orders the bodies by floor, then the roofs of a floor, then its porches', () => {
    const project = {
      floors: [
        sampleFloor('ground', 0, {
          roofs: [legBRoof(), legARoof()],
          porches: [joinedSamplePorch()],
        }),
        sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [mainRoof()] }),
      ],
    }

    const placed = placedRoofBodies(project)

    expect(placed.map(({ body }) => body.roof.id)).toEqual([
      legBRoof().id,
      legARoof().id,
      'porch-joined',
      mainRoof().id,
    ])
    const orders = placed.map(({ order }) => order)
    expect(orders).toEqual([...orders].sort((a, b) => a - b))
    expect(new Set(orders).size).toBe(orders.length)
  })

  it('gives a porch with a roof a body with the porch id and the porch plate height', () => {
    const [placed] = placedRoofBodies(oneStory([], [joinedSamplePorch()]))

    expect(placed?.body.roof.id).toBe('porch-joined')
    expect(placed?.body.plateHeight).toBe(JOINED_PORCH_PLATE_HEIGHT_MM)
  })

  it('gives no body for a porch with no roof', () => {
    const open = joinedSamplePorch()
    delete open.roof

    expect(placedRoofBodies(oneStory([], [open]))).toEqual([])
  })

  it('skips a roof the roof rules reject and keeps the roofs beside it', () => {
    const allGable = sampleRoof(
      { south: 'gable', north: 'gable', east: 'gable', west: 'gable' },
      { id: 'roof-all-gable' },
    )

    expect(idsOf(oneStory([allGable, mainRoof()]))).toEqual([mainRoof().id])
  })

  it('skips a porch the porch rules reject and keeps the porches beside it', () => {
    const rejected = joinedSamplePorch({ id: 'porch-rejected', deckDrop: -1 })
    const accepted = joinedSamplePorch({ id: 'porch-accepted' })

    expect(idsOf(oneStory([], [rejected, accepted]))).toEqual(['porch-accepted'])
  })

  it('gives a roof listed clockwise to the body counterclockwise', () => {
    const clockwise: Roof = mainRoof()
    clockwise.outline = [...clockwise.outline].reverse()

    const [placed] = placedRoofBodies(oneStory([clockwise]))

    const corners = placed?.body.roof.outline.map((edge) => edge.start) ?? []
    expect(polygonArea(corners)).toBeGreaterThan(0)
  })

  it('gives a roof with no plate height the ceiling height of its floor', () => {
    const project = {
      floors: [
        {
          ...sampleFloor('ground', 0, { roofs: [sampleRoofWithoutPlateHeight()] }),
          defaultCeilingHeight: SHORT_CEILING_MM,
        },
      ],
    }

    const [placed] = placedRoofBodies(project)

    expect(placed?.body.plateHeight).toBe(SHORT_CEILING_MM)
  })
})

describe('the porch roof body against a roof of its floor', () => {
  const PORCH_ID = 'porch-joined'

  function porchStartsOf(project: Parameters<typeof placedRoofBodies>[0]) {
    const placed = placedRoofBodies(project).find(({ body }) => body.roof.id === PORCH_ID)
    return {
      starts: placed?.body.roof.outline.map((edge) => edge.start),
      source: placed?.source,
    }
  }

  it('runs the wall-height porch roof 1500 mm on past its wall', () => {
    const porch = wallHeightPorch()

    const { starts, source } = porchStartsOf(oneStory([mainRoof()], [porch]))

    expect(starts).toEqual([
      { x: 2000, y: -2000 },
      { x: 8000, y: -2000 },
      { x: 8000, y: 1500 },
      { x: 2000, y: 1500 },
    ])
    expect(source).toBe(porch)
  })

  it('keeps the porch roof under the eave at its wall', () => {
    const { starts } = porchStartsOf(oneStory([mainRoof()], [joinedSamplePorch()]))

    expect(starts).toContainEqual({ x: 8000, y: 0 })
    expect(starts).toContainEqual({ x: 2000, y: 0 })
  })

  it('keeps the porch roof at its wall when the only roof is on another floor', () => {
    const project = {
      floors: [
        sampleFloor('ground', 0, { porches: [wallHeightPorch()] }),
        sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [mainRoof()] }),
      ],
    }

    const { starts } = porchStartsOf(project)

    expect(starts).toContainEqual({ x: 8000, y: 0 })
    expect(starts).toContainEqual({ x: 2000, y: 0 })
  })
})
