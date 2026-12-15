import { describe, it } from 'vitest'
import { expectPieces, rectangleRoof, wallOn, wallsOf } from './joined-gable-end-walls-test-support'
import { oneStory, sampleFloor, UPPER_FLOOR_ELEVATION_MM } from './joined-roof-samples-test-support'

const HOST_ID = 'roof-host'

/** A 4 m by 3 m hip roof from the origin, whose west and east walls cross the line y = 1000. */
function hipOverTheWall() {
  return rectangleRoof(
    'roof-other',
    { southWest: { x: 0, y: 0 }, northEast: { x: 4000, y: 3000 } },
    ['eave', 'eave', 'eave', 'eave'],
  )
}

/** A gable body whose north gable end is the wall on y = 1000 from x = -2000 to x = 6000. */
function hostAcrossTheHip() {
  return rectangleRoof(
    HOST_ID,
    { southWest: { x: -2000, y: -1500 }, northEast: { x: 6000, y: 1000 } },
    ['gable', 'eave', 'gable', 'eave'],
  )
}

describe('joinedGableEndWalls of a wall that crosses the outline of another body', () => {
  it('starts a piece at each side of the outline, where the bottom meets the other roof', () => {
    const project = oneStory([hipOverTheWall(), hostAcrossTheHip()])

    expectPieces(wallOn(wallsOf(project, HOST_ID), 'north'), [
      [0, 2000, 2700, 3700, 2700, 2700],
      [2000, 3000, 3700, 4200, 2700, 3200],
      [3000, 4000, 4200, 4700, 3200, 3200],
      [4000, 5000, 4700, 4200, 3200, 3200],
      [5000, 6000, 4200, 3700, 3200, 2700],
      [6000, 8000, 3700, 2700, 2700, 2700],
    ])
  })

  it('ignores an outline edge within the length tolerance of the ridge of the wall', () => {
    const hip = rectangleRoof(
      'roof-other',
      { southWest: { x: 2000.0005, y: 0 }, northEast: { x: 5000, y: 3000 } },
      ['eave', 'eave', 'eave', 'eave'],
    )

    const walls = wallsOf(oneStory([hip, hostAcrossTheHip()]), HOST_ID)

    expectPieces(wallOn(walls, 'north'), [
      [0, 1000, 2700, 3200, 2700, 2700],
      [1000, 2000, 3200, 3700, 2700, 3200],
      [2000, 3000, 3700, 4200, 3200, 3200],
      [3000, 4000, 4200, 4700, 3200, 2700],
      [4000, 8000, 4700, 2700, 2700, 2700],
    ])
  })

  it('does not join the parts of one half of the wall across the roof that hides the middle', () => {
    const narrowHip = rectangleRoof(
      'roof-other',
      { southWest: { x: 2500, y: 0 }, northEast: { x: 4000, y: 3000 } },
      ['eave', 'eave', 'eave', 'eave'],
    )
    const upper = sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [narrowHip] })
    const ground = sampleFloor('ground', 0, { roofs: [hostAcrossTheHip()] })

    const walls = wallsOf({ floors: [ground, upper] }, HOST_ID)

    expectPieces(wallOn(walls, 'north'), [
      [0, 2000, 2700, 3700, 2700, 2700],
      [3500, 4000, 4450, 4700, 2700, 2700],
      [4000, 8000, 4700, 2700, 2700, 2700],
    ])
  })
})
