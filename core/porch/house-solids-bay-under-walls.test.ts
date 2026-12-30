import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, houseWall, houseWalls } from '../bay/bay-house-test-support'
import { sampleBoxBay } from '../bay/bay-test-support'
import { pointInPolygon } from '../geometry/polygon'
import { houseSolids } from './house-solids'

// The box bay is 1800 by 450: its returns are on x = 3100 and x = 4900, its front on y = -450.
const BAY = sampleBoxBay({ position: 4000, side: 'negative' })
const INSIDE_THE_FACETS = [
  { x: 4000, y: -300 },
  { x: 3200, y: -200 },
  { x: 4800, y: -200 },
]

const LEFT_RETURN = houseWall('left', { x: 3100, y: 0 }, { x: 3100, y: -4000 })
const RIGHT_RETURN = houseWall('right', { x: 4900, y: 0 }, { x: 4900, y: -4000 })
const TRACE_OF_THE_BAY = [
  houseWall('trace-left', { x: 3100, y: 0 }, { x: 3100, y: -450 }),
  houseWall('trace-front', { x: 3100, y: -450 }, { x: 4900, y: -450 }),
  houseWall('trace-right', { x: 4900, y: -450 }, { x: 4900, y: 0 }),
]

describe('a bay whose facets lie under drawn walls', () => {
  it.each([
    { label: 'walls run along both returns', drawn: [LEFT_RETURN, RIGHT_RETURN] },
    { label: 'a wall runs along one return', drawn: [LEFT_RETURN] },
    { label: 'three walls trace the bay', drawn: TRACE_OF_THE_BAY },
  ])('still holds the space inside its facets where $label', ({ drawn }) => {
    const floor = houseFloor([BAY], { walls: [...houseWalls(), ...drawn] })

    const bays = houseSolids(houseProject(floor)).filter(({ kind }) => kind === 'bay')

    expect(bays.map(({ id }) => id)).toEqual([BAY.id])
    const footprint = bays[0]?.footprint ?? []
    expect(INSIDE_THE_FACETS.filter((point) => !pointInPolygon(point, footprint))).toEqual([])
  })
})
