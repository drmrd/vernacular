import { southBay } from './bay-house-test-support'
import { sampleBoxBay } from './bay-test-support'

const DEPTH_MM = 600
const DEEPER_BOX_SIDE_MM = 625
const DEEPER_CANTED_SIDE_MM = 700
const STEEPER_SIDE_DEGREES = 60
const THIN_WALL_MM = 100

const skewedBox = sampleBoxBay({ side: 'negative', depth: DEPTH_MM, endDepth: DEEPER_BOX_SIDE_MM })

/** The bays with two depths whose faces are pinned, on a host wall 150 mm thick. */
export const SKEWED_BOX = { name: 'a skewed box bay', bay: skewedBox }
export const THIN_SKEWED_BOX = {
  name: 'a skewed box bay of thin walls',
  bay: { ...skewedBox, wallThickness: THIN_WALL_MM },
}
export const SKEWED_CANTED = {
  name: 'a skewed canted bay',
  bay: southBay({ endDepth: DEEPER_CANTED_SIDE_MM }),
}
export const SHALLOWER_END_CANTED = {
  name: 'a canted bay with the shallower side at the end',
  bay: southBay({ depth: DEEPER_CANTED_SIDE_MM, endDepth: DEPTH_MM }),
}
export const UNEQUAL_ANGLE_CANTED = {
  name: 'a skewed canted bay with unequal angles',
  bay: southBay({ endSideAngle: STEEPER_SIDE_DEGREES, endDepth: DEEPER_CANTED_SIDE_MM }),
}
