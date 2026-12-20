import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import type { Bay } from '../model/bay'
import type { Point, Project } from '../model/types'
import { floorStoryCover } from './floor-story-cover'

const HOUSE_FLOOR_ID = 'ground'

/** The room of the house keeps an outline of its own: 4000 by 3000, inside the walls. */
const CUSTOM_OUTLINE: Point[] = [
  { x: 1000, y: 1000 },
  { x: 5000, y: 1000 },
  { x: 5000, y: 4000 },
  { x: 1000, y: 4000 },
]

function houseWithCustomOutline(bays: readonly Bay[]): Project {
  const project = houseProject(houseFloor(bays))
  return {
    ...project,
    roomRecords: [
      {
        id: 'house-record',
        floorId: HOUSE_FLOOR_ID,
        boundary: ['south', 'east', 'north', 'west'].map((wallId) => ({ wallId })),
        customPolygon: CUSTOM_OUTLINE,
      },
    ],
  }
}

function roofCorners(project: Project): Point[][] {
  const cover = floorStoryCover(project, HOUSE_FLOOR_ID)
  if ('refusal' in cover) throw new Error(`the story was refused: ${cover.refusal}`)
  return cover.roofs.map((roof) =>
    roof.outline
      .map(({ start }) => ({ x: start.x, y: start.y }))
      .sort((a, b) => a.x - b.x || a.y - b.y),
  )
}

const OUTLINE_CORNERS = [
  [
    { x: 1000, y: 1000 },
    { x: 1000, y: 4000 },
    { x: 5000, y: 1000 },
    { x: 5000, y: 4000 },
  ],
]

describe('covering a story whose room has a custom outline', () => {
  it('follows the custom outline when the floor has no bay', () => {
    expect(roofCorners(houseWithCustomOutline([]))).toEqual(OUTLINE_CORNERS)
  })

  it('follows the custom outline when the floor has a bay', () => {
    expect(roofCorners(houseWithCustomOutline([southBay()]))).toEqual(OUTLINE_CORNERS)
  })
})
