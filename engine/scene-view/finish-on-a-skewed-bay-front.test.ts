import { describe, expect, it } from 'vitest'

import { colorFromHex, exteriorRegionRef, solidTreatment, surfaceKey } from '../../core'
import { houseFloor, houseProject } from '../../core/bay/bay-house-test-support'
import { SKEWED_BOX } from '../../core/bay/bay-two-depths-face-test-support'
import { pickScene } from '../scene/pick-scene'
import {
  FACET_WALL_IDS,
  drawnAt,
  faceOf,
  lookOf,
  sceneOfHouse,
} from '../scene/room-band-wall-face-test-support'
import { level, type Sight } from '../scene/room-slab-band-test-support'

const FINISH = '#883322'
/** Above the heads of the facet windows. */
const OVER_THE_WINDOWS_MM = 2400
const [WEST, FRONT, EAST] = FACET_WALL_IDS as [string, string, string]

// The bay stands from 3100 to 4900 on the south wall. Its front runs from 600 deep to 625 deep.
const PLACES_ON_THE_FRONT = [3300, 4000, 4700]
const fromTheRoom = (x: number): Sight => ({ from: { x, y: 1000 }, to: { x, y: 0 } })
const fromOutside = (x: number): Sight => ({ from: { x, y: -3000 }, to: { x, y: 0 } })
const INTO_THE_SIDES = [
  { wall: WEST, sight: { from: { x: 4000, y: -300 }, to: { x: 3000, y: -300 } } },
  { wall: EAST, sight: { from: { x: 4000, y: -300 }, to: { x: 5000, y: -300 } } },
]

/** The house with a finish on the room face of the slanted front, and on no other face. */
function rootWithFinishedFront() {
  const paint = {
    [surfaceKey(faceOf(FRONT, 'left'))]: solidTreatment(colorFromHex(FINISH), 'matte'),
  }
  const house = { ...houseProject(houseFloor([SKEWED_BOX.bay])), paint }
  return sceneOfHouse(house, { paint }).root
}

describe('a finish on the room face of the slanted front of a bay', () => {
  it('covers that face from one corner to the other', () => {
    const root = rootWithFinishedFront()

    for (const x of PLACES_ON_THE_FRONT) {
      const { material } = drawnAt(root, fromTheRoom(x), OVER_THE_WINDOWS_MM)
      expect(lookOf(material).color, `at ${x}`).toBe(FINISH)
    }
  })

  it('stays off the outer face and off both sides of the bay', () => {
    const root = rootWithFinishedFront()
    const others = [fromOutside(4000), ...INTO_THE_SIDES.map(({ sight }) => sight)]

    for (const sight of others) {
      const { material } = drawnAt(root, sight, OVER_THE_WINDOWS_MM)
      expect(lookOf(material).color, `to ${sight.to.x}`).not.toBe(FINISH)
    }
  })

  it('goes on the face that a click there names', () => {
    const root = rootWithFinishedFront()
    const surfaceAt = (sight: Sight) => pickScene(level(sight, OVER_THE_WINDOWS_MM), root).surface

    expect(surfaceAt(fromTheRoom(4700))).toEqual(faceOf(FRONT, 'left'))
    expect(surfaceAt(fromOutside(4700))).toEqual(exteriorRegionRef(FRONT, 'right'))
    for (const { wall, sight } of INTO_THE_SIDES) {
      expect(surfaceAt(sight)).toEqual(faceOf(wall, 'left'))
    }
  })
})
