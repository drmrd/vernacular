import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import type { Floor } from '../model/types'
import { sampleRoof } from '../roof/roof-samples-test-support'
import { roofHeightQueryFor } from './roof-height-query'

const GROUND = 'floor-ground'
const RIDGE_POINT = { x: 5000, y: 3000 }
const RIDGE_HEIGHT_MM = 4200
const FAR_OUTSIDE_POINT = { x: 20000, y: 3000 }

function groundFloorWithHipRoof(): Floor {
  return { ...createFloor('Ground', { id: GROUND, elevation: 0 }), roofs: [sampleRoof()] }
}

describe('roofHeightQueryFor', () => {
  it('answers the height of the roof surface over a plan point', () => {
    const query = roofHeightQueryFor({ floors: [groundFloorWithHipRoof()] })

    expect(query(RIDGE_POINT)).toBe(RIDGE_HEIGHT_MM)
  })

  it('answers undefined where no roof covers the plan point', () => {
    const query = roofHeightQueryFor({ floors: [groundFloorWithHipRoof()] })

    expect(query(FAR_OUTSIDE_POINT)).toBeUndefined()
  })
})
