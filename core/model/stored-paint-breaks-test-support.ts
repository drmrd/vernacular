// The stored finishes that a rule of a pattern or of a brick refuses.

import { runningBond } from '../commands/testing/brick-bond-fixture'
import { FIXTURE_IDS } from '../commands/testing/extensions-fixture'
import { colorFromHex } from '../color/color'
import { patternTreatment, surfaceKey, type SurfaceTreatment } from './paint'
import { storedBreak, type StoredBreak } from './stored-break-test-support'

const CHIMNEY_KEY = surfaceKey({ kind: 'chimney', chimneyId: FIXTURE_IDS.mainChimney })
const JOINT_THICKER_THAN_A_COURSE_MM = 80

/** The main stack of the fixture in the finish. A finish is no element, so none is at fault. */
function onTheMainStack(treatment: SurfaceTreatment): Pick<StoredBreak, 'change' | 'elements'> {
  return {
    change: (project) => {
      project.paint = { ...project.paint, [CHIMNEY_KEY]: treatment }
    },
    elements: [],
  }
}

export const STORED_PAINT_BREAKS = [
  storedBreak(
    'brick/joint-fits',
    'a joint of 80 mm in courses of 67.7 mm',
    onTheMainStack(runningBond({ joint: JOINT_THICKER_THAN_A_COURSE_MM })),
  ),
  storedBreak(
    'length/positive',
    'a pattern of size 0',
    onTheMainStack(patternTreatment('coursed-stone', 0, [colorFromHex('#9a968c')])),
  ),
]
