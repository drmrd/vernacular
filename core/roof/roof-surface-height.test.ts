import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import type { Floor, Project } from '../model/types'
import type { Roof } from '../model/roof'
import type { Porch } from '../model/porch'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import { mainRoof, oneStory, wallHeightPorch } from './joined-roof-samples-test-support'
import { roofSurfaceHeightAt } from './roof-surface-height'
import { SAMPLE_PLATE_HEIGHT_MM, sampleRoof } from './roof-samples-test-support'

/** The middle of the 10 m by 6 m sample, 3000 mm from each long eave, where a hip is at its ridge. */
const SAMPLE_CENTER = { x: 5000, y: 3000 }
/** The pitch of 0.5 raises the surface 1500 mm over the 3000 mm from an eave to the middle. */
const HIP_HEIGHT_AT_CENTER_MM = 4200
/** The rise over the 3000 mm from an eave to the middle. */
const RISE_TO_CENTER_MM = 1500
const UPPER_ELEVATION_MM = 3000
const LOW_UPPER_ELEVATION_MM = 1000
const TALLER_PLATE_HEIGHT_MM = 3500
/** 3500 + 0.5 * 3000, the same rise over the middle as the hip. */
const TALLER_HEIGHT_AT_CENTER_MM = 5000
const LOW_PLATE_HEIGHT_MM = 500
/** Well past the 400 mm overhang of the sample, so no footprint holds it. */
const OUTSIDE_POINT = { x: 20_000, y: 3000 }

function floorWith(id: string, elevation: number, roofs?: Roof[]): Floor {
  const floor = createFloor('Floor', { id, elevation })
  return roofs ? { ...floor, roofs } : floor
}

function projectOf(floors: Floor[]): Pick<Project, 'floors'> {
  return { floors }
}

describe('roofSurfaceHeightAt', () => {
  it('gives the height of a hip roof over its middle on a floor at elevation 0', () => {
    const project = projectOf([floorWith('ground', 0, [sampleRoof()])])

    expect(roofSurfaceHeightAt(project, SAMPLE_CENTER)).toBe(HIP_HEIGHT_AT_CENTER_MM)
  })

  it('adds the elevation of the floor that holds the roof', () => {
    const project = projectOf([floorWith('upper', UPPER_ELEVATION_MM, [sampleRoof()])])

    expect(roofSurfaceHeightAt(project, SAMPLE_CENTER)).toBe(
      UPPER_ELEVATION_MM + HIP_HEIGHT_AT_CENTER_MM,
    )
  })

  it('gives the highest surface where two roofs of one outline overlap', () => {
    const taller = sampleRoof({}, { id: 'roof-taller', plateHeight: TALLER_PLATE_HEIGHT_MM })
    const project = projectOf([floorWith('ground', 0, [taller, sampleRoof()])])

    expect(SAMPLE_PLATE_HEIGHT_MM).toBeLessThan(TALLER_PLATE_HEIGHT_MM)
    expect(roofSurfaceHeightAt(project, SAMPLE_CENTER)).toBe(TALLER_HEIGHT_AT_CENTER_MM)
  })

  it('gives the highest world height across floors when a later floor is higher', () => {
    const lowPlate = sampleRoof({}, { id: 'roof-upper', plateHeight: LOW_PLATE_HEIGHT_MM })
    const project = projectOf([
      floorWith('ground', 0, [sampleRoof()]),
      floorWith('upper', UPPER_ELEVATION_MM, [lowPlate]),
    ])

    expect(roofSurfaceHeightAt(project, SAMPLE_CENTER)).toBe(
      UPPER_ELEVATION_MM + LOW_PLATE_HEIGHT_MM + RISE_TO_CENTER_MM,
    )
  })

  it('gives the highest world height across floors when the first floor is higher', () => {
    const taller = sampleRoof({}, { id: 'roof-taller', plateHeight: TALLER_PLATE_HEIGHT_MM })
    const lowPlate = sampleRoof({}, { id: 'roof-upper', plateHeight: LOW_PLATE_HEIGHT_MM })
    const project = projectOf([
      floorWith('ground', 0, [taller]),
      floorWith('upper', LOW_UPPER_ELEVATION_MM, [lowPlate]),
    ])

    expect(roofSurfaceHeightAt(project, SAMPLE_CENTER)).toBe(TALLER_HEIGHT_AT_CENTER_MM)
  })

  it('answers for a roof whose corners are listed clockwise', () => {
    const clockwise = sampleRoof()
    const [south, east, north, west] = clockwise.outline
    if (!south || !east || !north || !west) throw new Error('The sample roof has four edges')
    clockwise.outline = [south, west, north, east]
    const project = projectOf([floorWith('ground', 0, [clockwise])])

    // Passing the unwound roof to roofBody would give outward half-planes that never meet,
    // an empty footprint, and so undefined here.
    expect(roofSurfaceHeightAt(project, SAMPLE_CENTER)).toBe(HIP_HEIGHT_AT_CENTER_MM)
  })

  it('gives undefined for a point outside every footprint', () => {
    const project = projectOf([floorWith('ground', 0, [sampleRoof()])])

    expect(roofSurfaceHeightAt(project, OUTSIDE_POINT)).toBeUndefined()
  })

  it('gives undefined for a project with no roof', () => {
    expect(roofSurfaceHeightAt(projectOf([]), SAMPLE_CENTER)).toBeUndefined()
  })

  it('gives undefined when the floors have no roofs key', () => {
    const project = projectOf([floorWith('ground', 0), floorWith('upper', UPPER_ELEVATION_MM)])

    expect(roofSurfaceHeightAt(project, SAMPLE_CENTER)).toBeUndefined()
  })

  describe('given a roof that the roof rules reject', () => {
    it('gives undefined over an all-gable roof', () => {
      const allGable = sampleRoof(
        { south: 'gable', north: 'gable', east: 'gable', west: 'gable' },
        { id: 'roof-all-gable' },
      )
      const project = projectOf([floorWith('ground', 0, [allGable])])

      expect(roofSurfaceHeightAt(project, SAMPLE_CENTER)).toBeUndefined()
    })

    it('gives undefined for a roof with an empty outline, even far from any roof', () => {
      const empty = sampleRoof({}, { id: 'roof-empty', outline: [] })
      const project = projectOf([floorWith('ground', 0, [empty])])

      expect(roofSurfaceHeightAt(project, OUTSIDE_POINT)).toBeUndefined()
    })

    it('still answers for a valid roof that sits beside a rejected one', () => {
      const allGable = sampleRoof(
        { south: 'gable', north: 'gable', east: 'gable', west: 'gable' },
        { id: 'roof-all-gable' },
      )
      const project = projectOf([floorWith('ground', 0, [allGable, sampleRoof()])])

      expect(roofSurfaceHeightAt(project, SAMPLE_CENTER)).toBe(HIP_HEIGHT_AT_CENTER_MM)
    })
  })
})

describe('roofSurfaceHeightAt over a porch with a roof', () => {
  /** 2700 plate + 0.25 pitch * 600 mm from the south eave line. */
  const PORCH_HEIGHT_AT_POINT_MM = 2850
  /** The floor wall height 2438 in place of the 2700 plate, same rise. */
  const FLOOR_PLATE_HEIGHT_AT_POINT_MM = 2588
  const OVER_PORCH = { x: 3000, y: 600 }
  const BESIDE_PORCH = { x: 3000, y: 3000 }
  const HIP_HEIGHT_AT_PORCH_POINT_MM = 3000

  function floorWithPorches(
    porches: Porch[],
    roofs?: Roof[],
    elevation = SAMPLE_PORCH_CONTEXT.floor.elevation,
  ): Floor {
    const floor = createFloor('Floor', {
      id: 'ground',
      elevation,
      defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
    })
    return { ...floor, porches, ...(roofs ? { roofs } : {}) }
  }

  it('gives the height of the porch roof over the porch', () => {
    const project = projectOf([floorWithPorches([samplePorch()])])

    expect(roofSurfaceHeightAt(project, OVER_PORCH)).toBe(PORCH_HEIGHT_AT_POINT_MM)
  })

  it('adds the elevation of the floor that holds the porch', () => {
    const project = projectOf([floorWithPorches([samplePorch()], undefined, UPPER_ELEVATION_MM)])

    expect(roofSurfaceHeightAt(project, OVER_PORCH)).toBe(
      UPPER_ELEVATION_MM + PORCH_HEIGHT_AT_POINT_MM,
    )
  })

  it('gives undefined for a point beside the porch', () => {
    const project = projectOf([floorWithPorches([samplePorch()])])

    expect(roofSurfaceHeightAt(project, BESIDE_PORCH)).toBeUndefined()
  })

  it('puts the roof on the wall height of the floor when the porch has no plate height', () => {
    const porch = samplePorch()
    delete porch.plateHeight
    const project = projectOf([floorWithPorches([porch])])

    expect(roofSurfaceHeightAt(project, OVER_PORCH)).toBe(FLOOR_PLATE_HEIGHT_AT_POINT_MM)
  })

  it('gives the higher surface where a roof lies over the porch roof', () => {
    const project = projectOf([floorWithPorches([samplePorch()], [sampleRoof()])])

    expect(roofSurfaceHeightAt(project, OVER_PORCH)).toBe(HIP_HEIGHT_AT_PORCH_POINT_MM)
  })

  it('gives the porch roof where it lies above a roof over the same point', () => {
    const low = sampleRoof({}, { id: 'roof-low', plateHeight: LOW_PLATE_HEIGHT_MM })
    const project = projectOf([floorWithPorches([samplePorch()], [low])])

    expect(roofSurfaceHeightAt(project, OVER_PORCH)).toBe(PORCH_HEIGHT_AT_POINT_MM)
  })

  it('gives nothing for a porch with no roof, though its columns and beam still stand', () => {
    const porch = samplePorch()
    delete porch.roof
    const project = projectOf([floorWithPorches([porch])])

    expect(roofSurfaceHeightAt(project, OVER_PORCH)).toBeUndefined()
  })

  it('gives nothing for a porch that breaks a rule', () => {
    const project = projectOf([floorWithPorches([samplePorch({ id: 'porch:sample' })])])

    expect(roofSurfaceHeightAt(project, OVER_PORCH)).toBeUndefined()
  })
})

describe('roofSurfaceHeightAt over a porch roof that runs on above the house roof', () => {
  /** The porch south plane, 2700 + 0.25 * (500 + 2000), where the house is at 2950. */
  const PORCH_HEIGHT_AT_POINT_MM = 3325

  it('reads the porch roof where it runs above the house roof', () => {
    const project = oneStory([mainRoof()], [wallHeightPorch()])

    expect(roofSurfaceHeightAt(project, { x: 5000, y: 500 })).toBe(PORCH_HEIGHT_AT_POINT_MM)
  })
})
