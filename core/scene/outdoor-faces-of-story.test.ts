import { describe, expect, it } from 'vitest'
import { HOUSE_FLOOR_ID, UPPER_FLOOR_ID, houseWithUpperFloor } from '../bay/bay-house-test-support'
import type { OutdoorFace } from './outdoor-faces'
import { outdoorFacesOfStory, outdoorSidesOf } from './outdoor-faces-of-story'
import { faceLines } from './outdoor-faces-test-support'
import { deriveSceneGraph } from './scene-graph'

const graph = deriveSceneGraph(houseWithUpperFloor())

describe('the outdoor faces of one story', () => {
  it.each([
    [HOUSE_FLOOR_ID, ''],
    [UPPER_FLOOR_ID, 'upper-'],
  ])('are those of the walls of the story %s alone', (floorId, prefix) => {
    expect(faceLines(outdoorFacesOfStory(graph, floorId))).toEqual([
      `${prefix}east right 0 to 6000`,
      `${prefix}north right 0 to 8000`,
      `${prefix}south right 0 to 8000`,
      `${prefix}west right 0 to 6000`,
    ])
  })

  it('are none for a story that the graph has no plan geometry for', () => {
    expect(outdoorFacesOfStory(graph, 'attic')).toEqual([])
    expect(outdoorFacesOfStory({}, HOUSE_FLOOR_ID)).toEqual([])
  })
})

function face(wallId: string, side: 'left' | 'right', fromMm = 0): OutdoorFace {
  return { wallId, side, fromMm, toMm: fromMm + 1000 }
}

describe('the sides of a wall that have an outdoor face', () => {
  const faces = [
    face('garden', 'right'),
    face('house', 'right'),
    face('house', 'right', 2000),
    face('garden', 'left'),
  ]

  it('are left before right, whatever the order of the faces', () => {
    expect(outdoorSidesOf(faces, 'garden')).toEqual(['left', 'right'])
  })

  it('name a side once when it has several faces', () => {
    expect(outdoorSidesOf(faces, 'house')).toEqual(['right'])
  })

  it('are none for a wall with no face', () => {
    expect(outdoorSidesOf(faces, 'partition')).toEqual([])
  })
})
