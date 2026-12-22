import { describe, expect, it } from 'vitest'
import {
  HOUSE_CLEAR_AREA_MM2,
  houseProject,
  houseWithUpperFloor,
  SAMPLE_BAY_GAIN_MM2,
  southBay,
  UPPER_FLOOR_ID,
} from '../bay/bay-house-test-support'
import { deriveSceneGraph } from './scene-graph'

/** A ground floor with no bay under an upper floor of the same plan, with an oriel on its south wall. */
function houseWithOrielAbove(support: 'bracket' | undefined) {
  const bay = southBay({ hostWallId: 'upper-south', ...(support === undefined ? {} : { support }) })
  return houseWithUpperFloor([bay])
}

function roomsOn(floorId: string, project: ReturnType<typeof houseProject>) {
  return deriveSceneGraph(project).rooms.filter((room) => room.floorId === floorId)
}

describe('an oriel on an upper floor', () => {
  it('grows the room of its own floor by the floor inside its facets', () => {
    const [room] = roomsOn(UPPER_FLOOR_ID, houseWithOrielAbove('bracket'))

    expect(room?.area).toBeCloseTo(HOUSE_CLEAR_AREA_MM2 + SAMPLE_BAY_GAIN_MM2, -1)
  })

  it('grows the room as much as the same bay with no support does', () => {
    const [oriel] = roomsOn(UPPER_FLOOR_ID, houseWithOrielAbove('bracket'))
    const [grounded] = roomsOn(UPPER_FLOOR_ID, houseWithOrielAbove(undefined))

    expect(oriel?.clearPolygon).toEqual(grounded?.clearPolygon)
  })

  it('leaves the rooms and the walls of the floor below as they were', () => {
    const below = (project: ReturnType<typeof houseProject>) => ({
      rooms: roomsOn('ground', project),
      walls: deriveSceneGraph(project).walls.filter((wall) => wall.floorId === 'ground'),
    })
    const withOriel = below(houseWithOrielAbove('bracket'))
    const without = below(houseWithUpperFloor())

    expect(withOriel.rooms[0]?.area).toBeCloseTo(HOUSE_CLEAR_AREA_MM2, -1)
    expect(withOriel.rooms).toEqual(without.rooms)
    expect(withOriel.walls).toEqual(without.walls)
  })
})
