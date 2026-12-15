import { describe, expect, it } from 'vitest'
import {
  expectPieces,
  rectangleRoof,
  wallOn,
  wallsOf,
  type PieceSpec,
} from './joined-gable-end-walls-test-support'
import {
  crossGableRoof,
  legARoof,
  legBRoof,
  mainRoof,
  oneStory,
  sampleFloor,
  shortGableRoof,
  underMain,
  UPPER_FLOOR_ELEVATION_MM,
} from './joined-roof-samples-test-support'

const HOST_ID = 'roof-host'
const WITHIN_TOLERANCE_OFFSETS_MM = [-0.0005, 0, 0.0005]

/** A gable body whose north gable end is on y = 500, so it lies across the main roof. */
function hostOnY500() {
  return rectangleRoof(
    HOST_ID,
    { southWest: { x: 2000, y: -1500 }, northEast: { x: 8000, y: 500 } },
    ['gable', 'eave', 'gable', 'eave'],
  )
}

/** A hip roof that is a 3000 mm square from the given south-west corner, with no gable ends. */
function squareHip(id: string, southWestX: number) {
  return rectangleRoof(
    id,
    { southWest: { x: southWestX, y: 0 }, northEast: { x: southWestX + 3000, y: 3000 } },
    ['eave', 'eave', 'eave', 'eave'],
  )
}

describe('joinedGableEndWalls of a wall over two planes of one roof surface', () => {
  it('keeps one piece across the seam between the two coplanar west planes of an L-shaped story', () => {
    const host = rectangleRoof(
      HOST_ID,
      { southWest: { x: 500, y: 4000 }, northEast: { x: 3000, y: 8000 } },
      ['eave', 'gable', 'eave', 'gable'],
    )

    const walls = wallsOf(oneStory([legARoof(), legBRoof(), host]), HOST_ID)

    expectPieces(wallOn(walls, 'west'), [
      [500, 2000, 2950, 3700, 2950, 2950],
      [2000, 3500, 3700, 2950, 2950, 2950],
    ])
  })
})

describe('joinedGableEndWalls of a gable end on the outline of another body', () => {
  it.each(WITHIN_TOLERANCE_OFFSETS_MM)(
    'leaves out the wall, as for one on the outline, when it is %f mm off the outline',
    (offset) => {
      const walls = wallsOf(underMain([crossGableRoof(offset)]), 'roof-gable')

      expect(walls.map(({ edgeId }) => edgeId)).toEqual(['south'])
    },
  )

  it('keeps the wall, as for one off the outline, when it is 0.01 mm off the outline', () => {
    const walls = wallsOf(underMain([crossGableRoof(-0.01)]), 'roof-gable')

    expect(walls.map(({ edgeId }) => edgeId)).toEqual(['south', 'north'])
    expectPieces(wallOn(walls, 'north'), [
      [0, 2000, 2700, 3700, 2700, 2700],
      [2000, 4000, 3700, 2700, 2700, 2700],
    ])
  })
})

describe('joinedGableEndWalls of a body on a raised story', () => {
  it('measures the bottom above the floor of the body, not above the ground', () => {
    const floor = sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, {
      roofs: [mainRoof(), shortGableRoof()],
    })

    const walls = wallsOf({ floors: [floor] }, shortGableRoof().id)

    expectPieces(wallOn(walls, 'north'), [
      [1000, 2000, 3200, 3700, 3200, 3200],
      [2000, 3000, 3700, 3200, 3200, 3200],
    ])
  })
})

describe('joinedGableEndWalls of a wall over the valley of two other bodies', () => {
  it('lets the bottom follow the cross gable up out of the main roof and back down', () => {
    const project = oneStory([mainRoof(), crossGableRoof(), hostOnY500()])

    const pieces: PieceSpec[] = [
      [500, 1500, 2950, 3450, 2950, 2950],
      [1500, 3000, 3450, 4200, 2950, 3700],
      [3000, 4500, 4200, 3450, 3700, 2950],
      [4500, 5500, 3450, 2950, 2950, 2950],
    ]
    expectPieces(wallOn(wallsOf(project, HOST_ID), 'north'), pieces)
  })
})

describe('joinedGableEndWalls of a wall over two bodies with ground between them', () => {
  it('raises the bottom under each body and keeps it at the plate between them', () => {
    const project = oneStory([
      squareHip('roof-east', 7000),
      squareHip('roof-west', 1000),
      hostOnY500(),
    ])

    expectPieces(wallOn(wallsOf(project, HOST_ID), 'north'), [
      [500, 1000, 2950, 3200, 2950, 2700],
      [1000, 3000, 3200, 4200, 2700, 2700],
      [3000, 4000, 4200, 3700, 2700, 2700],
      [4000, 4500, 3700, 3450, 2700, 2950],
      [4500, 5500, 3450, 2950, 2950, 2950],
    ])
  })
})
