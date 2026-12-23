import { describe, expect, it } from 'vitest'
import {
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  type Bay,
  type Opening,
  type Project,
} from '../../core'
import { sampleBay } from '../../core/bay/bay-test-support'
import { placementOverlap, placementWouldOverlap } from './place-opening'

const GROUND_FLOOR_ID = 'floor-ground'
const UPPER_FLOOR_ID = 'floor-upper'
const HOST_WALL_ID = 'south'

function projectWithBays(bays: Bay[], openings: Opening[] = []): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: HOST_WALL_ID })
  project.floors = [
    { ...createFloor('Ground', { id: GROUND_FLOOR_ID }), walls: [wall], openings, bays },
    createFloor('Upper', { id: UPPER_FLOOR_ID }),
  ]
  return project
}

// The sample bay stands on the host wall from 2800 to 5200.
const project = projectWithBays([sampleBay()])

function doorAt(position: number, width = 900) {
  return createOpening({ id: 'new-door', type: 'door', hostWallId: HOST_WALL_ID, position, width })
}

describe('placing an opening beside a bay', () => {
  it('refuses a place that overlaps the span of a bay on the same wall and floor', () => {
    expect(placementWouldOverlap(project, GROUND_FLOOR_ID, doorAt(3000))).toBe(true)
  })

  it('allows a place that only touches the span of a bay', () => {
    expect(placementWouldOverlap(project, GROUND_FLOOR_ID, doorAt(2800 - 450))).toBe(false)
    expect(placementWouldOverlap(project, GROUND_FLOOR_ID, doorAt(5200 + 450))).toBe(false)
  })

  it('allows a place on the same wall id of another floor that has no bay', () => {
    expect(placementWouldOverlap(project, UPPER_FLOOR_ID, doorAt(3000))).toBe(false)
  })

  it('still refuses a place that overlaps an opening when the floor also has a bay', () => {
    const door = createOpening({
      id: 'door-1',
      type: 'door',
      hostWallId: HOST_WALL_ID,
      position: 1000,
      width: 900,
    })
    const withDoor = projectWithBays([sampleBay()], [door])

    expect(placementWouldOverlap(withDoor, GROUND_FLOOR_ID, doorAt(1200))).toBe(true)
  })
})

describe('what stands in the way of a new opening', () => {
  const door = createOpening({
    id: 'door-1',
    type: 'door',
    hostWallId: HOST_WALL_ID,
    position: 1000,
    width: 900,
  })
  const withDoor = projectWithBays([sampleBay()], [door])

  it.each([
    ['the bay', 3000, 'bay-overlap'],
    ['the other opening', 1200, 'opening-overlap'],
    ['nothing', 6500, null],
  ])('is %s for a door at %s mm', (_what, position, inTheWay) => {
    expect(placementOverlap(withDoor, GROUND_FLOOR_ID, doorAt(position))).toBe(inTheWay)
  })
})
