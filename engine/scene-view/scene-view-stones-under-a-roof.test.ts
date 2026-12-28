import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { roofParametersOf, setRoofParameters, type Roof } from '../../core'
import { HOUSE_FLOOR_ID } from '../../core/bay/bay-house-test-support'
import { boxRoof } from '../../core/commands/testing/box-roof'
import { worldBoxOf } from '../scene/opening-motion-test-support'
import { UNDER_THE_ROOF } from '../scene/wall-top-cut-test-support'
import {
  STONE_STORY,
  houseWith,
  objectOf,
  onScreen,
  partOf,
  stonesUnder,
  windowWith,
} from './scene-view-opening-stones-test-support'

const HIGH_PLATE_MM = 2700
const LOW_PLATE_MM = 2300
const PITCH = 0.5
/** The front of a lintel is 20 out from the outer face, which is 75 out from the plate line. */
const LINTEL_FRONT_MM = 95

const ROOF: Roof = {
  ...boxRoof('roof', { widthMm: 8000, depthMm: 6000, pitch: PITCH }),
  plateHeight: HIGH_PLATE_MM,
}

/** As the roof tools draw it: the outline on the outer faces of the walls, at the wall height. */
const ROOF_FROM_THE_OUTER_FACES: Roof = {
  ...boxRoof('roof', {
    westMm: -75,
    southMm: -75,
    widthMm: 8150,
    depthMm: 6150,
    pitch: PITCH,
  }),
  plateHeight: HIGH_PLATE_MM,
}

/** The top of a lintel that the roof lowers: the height of the roofing less the gap under it. */
function under(roofing: number): number {
  return roofing - UNDER_THE_ROOF
}

function lintelTop(root: THREE.Object3D): number {
  const lintel = stonesUnder(objectOf(root)).find((mesh) => partOf(mesh) === 'lintel')
  if (lintel === undefined) throw new Error('expected a lintel over the window')
  return worldBoxOf(lintel).max.y
}

describe('the lintel of a window under a roof in the 3D view', () => {
  it('goes down with the roof and comes back up with it', () => {
    const { view, show, dispatcher } = onScreen(
      { ...houseWith(windowWith()), roofs: [ROOF] },
      STONE_STORY,
    )
    expect(lintelTop(view.root)).toBeCloseTo(2303, 2)

    const low = { ...roofParametersOf(ROOF), plateHeight: LOW_PLATE_MM }
    dispatcher.dispatch(setRoofParameters(HOUSE_FLOOR_ID, ROOF.id, low))
    show()
    expect(lintelTop(view.root)).toBeCloseTo(under(LOW_PLATE_MM - LINTEL_FRONT_MM * PITCH), 2)

    dispatcher.undo()
    show()
    expect(lintelTop(view.root)).toBeCloseTo(2303, 2)
  })

  it('follows the pitch of a roof that starts at the outer face of its wall', () => {
    const highWindow = windowWith({ height: 1600 })
    const { view, show, dispatcher } = onScreen(
      { ...houseWith(highWindow), roofs: [ROOF_FROM_THE_OUTER_FACES] },
      STONE_STORY,
    )
    // The front of the lintel is 20 out from the plate line.
    expect(lintelTop(view.root)).toBeCloseTo(under(HIGH_PLATE_MM - 20 * PITCH), 2)

    const steep = { ...roofParametersOf(ROOF_FROM_THE_OUTER_FACES), pitch: 1 }
    dispatcher.dispatch(setRoofParameters(HOUSE_FLOOR_ID, ROOF.id, steep))
    show()
    expect(lintelTop(view.root)).toBeCloseTo(under(HIGH_PLATE_MM - 20), 2)

    dispatcher.undo()
    show()
    expect(lintelTop(view.root)).toBeCloseTo(under(HIGH_PLATE_MM - 20 * PITCH), 2)
  })
})
